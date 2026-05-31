package github

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"time"

	"wos/internal/db"

	gh "github.com/google/go-github/v62/github"
	"golang.org/x/oauth2"
)

type Poller struct {
	database *sql.DB
	ticker   *time.Ticker
	stop     chan struct{}
}

func NewPoller(database *sql.DB) *Poller {
	return &Poller{
		database: database,
		stop:     make(chan struct{}),
	}
}

func (p *Poller) Start() {
	p.ticker = time.NewTicker(1 * time.Hour)
	go func() {
		// sync immediately on start
		p.Sync()
		for {
			select {
			case <-p.ticker.C:
				p.Sync()
			case <-p.stop:
				return
			}
		}
	}()
}

func (p *Poller) Stop() {
	close(p.stop)
	if p.ticker != nil {
		p.ticker.Stop()
	}
}

func (p *Poller) Sync() {
	pat, err := db.GetConfig(p.database, "github_pat")
	if err != nil || pat == "" {
		return
	}
	username, err := db.GetConfig(p.database, "github_username")
	if err != nil || username == "" {
		return
	}

	log.Println("[poller] syncing GitHub activity for", username)

	client := newClient(pat)
	ctx := context.Background()

	since := time.Now().AddDate(0, 0, -30)

	if err := p.fetchEvents(ctx, client, username, since); err != nil {
		log.Println("[poller] error fetching events:", err)
		// Flag token expiry in DB so the frontend can detect it on next user action
		if isUnauthorized(err) {
			_ = db.SetConfig(p.database, "token_expired", "true")
			log.Println("[poller] token appears expired — flagged for re-auth")
		}
	}
}

func isUnauthorized(err error) bool {
	if err == nil {
		return false
	}
	return strings.Contains(err.Error(), "401") || strings.Contains(err.Error(), "Bad credentials")
}

func newClient(pat string) *gh.Client {
	ts := oauth2.StaticTokenSource(&oauth2.Token{AccessToken: pat})
	tc := oauth2.NewClient(context.Background(), ts)
	return gh.NewClient(tc)
}

func (p *Poller) fetchEvents(ctx context.Context, client *gh.Client, username string, since time.Time) error {
	opts := &gh.ListOptions{PerPage: 100}
	for {
		events, resp, err := client.Activity.ListEventsPerformedByUser(ctx, username, false, opts)
		if err != nil {
			return err
		}

		done := false
		for _, event := range events {
			if event.GetCreatedAt().Before(since) {
				done = true
				break
			}
			if err := p.processEvent(event); err != nil {
				log.Printf("[poller] error processing event %s: %v", event.GetID(), err)
			}
		}

		if done || resp.NextPage == 0 {
			break
		}
		opts.Page = resp.NextPage
	}
	return nil
}

func (p *Poller) processEvent(event *gh.Event) error {
	id := "gh-" + event.GetID()
	t := event.GetType()
	createdAt := event.GetCreatedAt().Time
	repo := event.GetRepo().GetName()

	rawBytes, _ := json.Marshal(event)
	raw := string(rawBytes)

	var evidence db.Evidence

	switch t {
	case "PushEvent":
		payload, err := event.ParsePayload()
		if err != nil {
			return err
		}
		push := payload.(*gh.PushEvent)
		count := len(push.Commits)
		title := fmt.Sprintf("%d commit(s) pushed to %s", count, push.GetRef())
		if count == 1 {
			title = fmt.Sprintf("Commit: %s", push.Commits[0].GetMessage())
		}
		evidence = db.Evidence{
			ID: id, Type: "commit", Title: title,
			Repo: repo, URL: "", Author: event.GetActor().GetLogin(),
			OccurredAt: createdAt, RawJSON: raw,
		}

	case "PullRequestEvent":
		payload, err := event.ParsePayload()
		if err != nil {
			return err
		}
		pr := payload.(*gh.PullRequestEvent)
		action := pr.GetAction()
		title := fmt.Sprintf("PR %s: %s", action, pr.GetPullRequest().GetTitle())
		evidence = db.Evidence{
			ID: id, Type: "pull_request", Title: title,
			Repo: repo, URL: pr.GetPullRequest().GetHTMLURL(),
			Author: event.GetActor().GetLogin(),
			OccurredAt: createdAt, RawJSON: raw,
		}

	case "PullRequestReviewEvent":
		payload, err := event.ParsePayload()
		if err != nil {
			return err
		}
		rev := payload.(*gh.PullRequestReviewEvent)
		title := fmt.Sprintf("Reviewed PR: %s", rev.GetPullRequest().GetTitle())
		evidence = db.Evidence{
			ID: id, Type: "review", Title: title,
			Repo: repo, URL: rev.GetPullRequest().GetHTMLURL(),
			Author: event.GetActor().GetLogin(),
			OccurredAt: createdAt, RawJSON: raw,
		}

	case "IssueCommentEvent":
		payload, err := event.ParsePayload()
		if err != nil {
			return err
		}
		ic := payload.(*gh.IssueCommentEvent)
		title := fmt.Sprintf("Comment on issue: %s", ic.GetIssue().GetTitle())
		evidence = db.Evidence{
			ID: id, Type: "issue_comment", Title: title,
			Repo: repo, URL: ic.GetComment().GetHTMLURL(),
			Author: event.GetActor().GetLogin(),
			OccurredAt: createdAt, RawJSON: raw,
		}

	case "CreateEvent":
		payload, err := event.ParsePayload()
		if err != nil {
			return err
		}
		ce := payload.(*gh.CreateEvent)
		title := fmt.Sprintf("Created %s: %s", ce.GetRefType(), ce.GetRef())
		evidence = db.Evidence{
			ID: id, Type: "branch_activity", Title: title,
			Repo: repo, URL: "", Author: event.GetActor().GetLogin(),
			OccurredAt: createdAt, RawJSON: raw,
		}

	default:
		return nil
	}

	return db.UpsertEvidence(p.database, evidence)
}

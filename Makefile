.PHONY: build run dev clean

# Build the full app: Next.js static export + Go binary
build:
	cd web && npm run build
	go build -o wos .

# Run the compiled binary
run: build
	./wos

# Dev mode: run Go + Next.js dev server separately
# Next.js proxies /api/* to the Go backend on :8080
dev:
	@echo "Starting Go backend on :8080 (background)..."
	@go run . &
	@echo "Starting Next.js dev server on :3000..."
	cd web && npm run dev

clean:
	rm -f wos
	rm -rf web/out web/.next

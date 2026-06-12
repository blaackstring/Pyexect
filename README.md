# Python Sandbox

A production-ready, secure Python 3.12 code execution platform.

## Architecture

```
Browser → Next.js Frontend → NestJS Backend → Docker Container Pool (gVisor)
                                    ↕
                                  Redis
```

## Security Layers

| Layer | Mechanism |
|-------|-----------|
| Runtime isolation | gVisor (runsc) kernel |
| Network | Disabled entirely (`NetworkDisabled: true`) |
| Filesystem | Read-only root (`ReadonlyRootfs: true`) |
| Memory | 128MB hard cap |
| CPU | 0.5 core (`CpuQuota: 50000`) |
| PIDs | Max 32 (prevents fork bombs) |
| Capabilities | All dropped (`CapDrop: ALL`) |
| Privileges | `no-new-privileges:true` |
| Environment | Zero vars passed to container |
| User | Non-root UID 1000 |
| Timeout | 10s hard kill |
| Output | 50KB cap |
| Static check | Banned-pattern pre-flight |
| Rate limit | 10 requests/min/IP |
| Input | Max 10,000 characters |

## Quick Start (Development)

### Prerequisites

- Docker Desktop with Docker daemon running
- Node.js 20+
- gVisor installed (for production; containers fall back to runc in dev)

### 1. Build the sandbox image

```bash
cd sandbox
docker build -t python-sandbox:latest .
```

### 2. Start the backend

```bash
cd backend
npm install
npm run start:dev
```

### 3. Start the frontend

```bash
cd pyexec
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Docker Compose (All Services)

```bash
# Build sandbox image first
docker build -t python-sandbox:latest ./sandbox

# Start everything
docker-compose up --build
```

## Project Structure

```
Pyexec/
├── pyexec/              # Next.js 14 frontend (App Router)
│   ├── app/             # Pages & layout
│   ├── components/      # CodeEditor, OutputPanel, StatusBar
│   └── Dockerfile
├── backend/             # NestJS backend
│   ├── src/
│   │   ├── execution/   # Controller, Service, DTO
│   │   └── sandbox/     # Container pool service
│   └── Dockerfile
├── sandbox/             # Minimal Python 3.12 Docker image
│   ├── Dockerfile
│   └── requirements.txt
└── docker-compose.yml
```

## Available Python Libraries

- `numpy` — numerical computing
- `pandas` — data analysis
- `matplotlib` — plotting (no display; save to `/tmp` or use `print`)

## API

### `POST /execute`

Streams execution via Server-Sent Events.

**Request:**
```json
{ "code": "print('hello')" }
```

**Events:**
```
data: {"status":"running"}
data: {"status":"done","stdout":"hello\n","stderr":"","executionTime":142}
```

### `GET /health`

Returns pool status.

## Cloud Run Deployment

Each service is independently deployable to Cloud Run:

- **Frontend**: Deploy `pyexec/` as a Cloud Run service
- **Backend**: Deploy `backend/` with Docker socket via Cloud Run Jobs or GKE
- **Sandbox image**: Push to Artifact Registry, reference via `SANDBOX_IMAGE` env var

> **Note:** gVisor requires GKE Sandbox or a VM with runsc installed. Cloud Run does not natively support custom runtimes.

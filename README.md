# 🌐 Social Media Platform — Microservices Project
> **Course:** Cloud and Edge Computing | **Institute:** IIIT-Allahabad

![Node.js](https://img.shields.io/badge/Node.js-18-green?logo=node.js)
![Docker](https://img.shields.io/badge/Docker-Compose-blue?logo=docker)
![Kubernetes](https://img.shields.io/badge/Kubernetes-Minikube-326CE5?logo=kubernetes)
![Express](https://img.shields.io/badge/Express-4.18-black?logo=express)

A fully containerized social media backend built with **Node.js**, **Docker**, and **Kubernetes**. Four independent microservices communicate over REST APIs, deployed locally with Docker Compose and orchestrated with Kubernetes (Minikube).

---

## 📐 Architecture

```
                [ Client ]
               /     |     \
            :3001  :3002  :3003
              |              |
  ┌─────────────────────────────────────────┐
  │         Docker Network / K8s Cluster    │
  │                                         │
  │  ┌─────────────┐   ┌─────────────┐      │
  │  │ auth-service│◄──│ user-service│      │ 
  │  │   :3001     │   │   :3002     │      │
  │  └──────┬──────┘   └─────────────┘      │
  │         │ JWT verify                    │
  │         ▼                               │
  │  ┌─────────────┐   ┌──────────────────┐ │
  │  │post-service │──►│notification-svc  │ │
  │  │   :3003     │   │    :3004         │ │
  │  └─────────────┘   └──────────────────┘ │
  └─────────────────────────────────────────┘
```

| Service | Port | Type | Responsibility |
|---|---|---|---|
| `auth-service` | 3001 | ClusterIP | Register, login, JWT issue & verify |
| `user-service` | 3002 | NodePort | User profiles, follow / unfollow |
| `post-service` | 3003 | NodePort | Posts, likes, comments, feed |
| `notification-service` | 3004 | ClusterIP | In-app notifications |

---

## 🗂️ Project Structure

```
social-media-platform/
├── auth-service/
│   ├── index.js
│   ├── package.json
│   └── Dockerfile
├── user-service/
│   ├── index.js
│   ├── package.json
│   └── Dockerfile
├── post-service/
│   ├── index.js
│   ├── package.json
│   └── Dockerfile
├── notification-service/
│   ├── index.js
│   ├── package.json
│   └── Dockerfile
├── k8s/
│   ├── secrets.yaml
│   ├── auth-service.yaml
│   ├── user-service.yaml
│   ├── post-service.yaml
│   └── notification-service.yaml
├── docker-compose.yml
└── README.md
```

---

## 🚀 Quick Start — Docker

### Prerequisites
- Docker Desktop installed and running

### Run all services
```bash
docker compose up --build
```

All 4 services start automatically. Test it:

```bash
# Register a user
curl -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","email":"alice@test.com","password":"pass123"}'

# Copy the token, then create a post
curl -X POST http://localhost:3003/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{"content":"Hello from microservices!"}'
```

### Stop
```bash
docker compose down
```

---

## ☸️ Kubernetes — Minikube

### Prerequisites
- [Minikube](https://minikube.sigs.k8s.io/docs/start/)
- [kubectl](https://kubernetes.io/docs/tasks/tools/)

### Deploy

```bash
# Start Minikube
minikube start --driver=docker

# Point Docker to Minikube's daemon
eval $(minikube docker-env)

# Build all images
docker build -t auth-service:latest ./auth-service
docker build -t user-service:latest ./user-service
docker build -t post-service:latest ./post-service
docker build -t notification-service:latest ./notification-service

# Deploy everything
kubectl apply -f k8s/

# Verify — all 7 pods should show 1/1 Running
kubectl get pods
kubectl get services
```

### Test via port-forward

```bash
kubectl port-forward service/auth-service 3001:3001 &
kubectl port-forward service/post-service 3003:3003 &
kubectl port-forward service/notification-service 3004:3004 &

curl -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"alice","email":"alice@test.com","password":"pass123"}'
```

### Useful commands

```bash
kubectl get pods                                          # List all pods
kubectl scale deployment post-service --replicas=4       # Scale up
kubectl delete pod <pod-name>                            # Delete — K8s auto-restarts
kubectl describe deployment auth-service                 # Deployment details
kubectl logs <pod-name>                                  # View logs
kubectl scale deployment auth-service --replicas=0       # Simulate outage
```

---

## 📡 API Reference

### Auth Service — `:3001`

| Method | Endpoint | Body | Description |
|---|---|---|---|
| `POST` | `/auth/register` | `{username, email, password}` | Register, returns JWT |
| `POST` | `/auth/login` | `{email, password}` | Login, returns JWT |
| `POST` | `/auth/verify` | `{token}` | Verify JWT (internal) |
| `GET` | `/health` | — | Health check |

### User Service — `:3002` 🔒

| Method | Endpoint | Body | Description |
|---|---|---|---|
| `GET` | `/users/:userId` | — | Get user profile |
| `PUT` | `/users/:userId` | `{bio, avatar}` | Update profile |
| `POST` | `/users/:userId/follow` | — | Follow a user |
| `DELETE` | `/users/:userId/follow` | — | Unfollow a user |
| `GET` | `/health` | — | Health check |

### Post Service — `:3003` 🔒

| Method | Endpoint | Body | Description |
|---|---|---|---|
| `GET` | `/posts` | — | Get all posts (newest first) |
| `POST` | `/posts` | `{content, imageUrl?}` | Create a post |
| `DELETE` | `/posts/:postId` | — | Delete own post |
| `POST` | `/posts/:postId/like` | — | Like a post |
| `POST` | `/posts/:postId/comment` | `{text}` | Comment on a post |
| `GET` | `/health` | — | Health check |

### Notification Service — `:3004`

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/notifications/:userId` | Get user notifications |
| `PATCH` | `/notifications/:id/read` | Mark as read |
| `DELETE` | `/notifications/:userId` | Clear all notifications |
| `GET` | `/health` | Health check |

> 🔒 Requires `Authorization: Bearer <token>` header

---

## ⚙️ Kubernetes Features

### Health Checks
Every service has readiness and liveness probes on `/health`:
- **Readiness** — pod only receives traffic once healthy
- **Liveness** — pod is automatically restarted if it stops responding

### Resource Limits

| Service | CPU Request | CPU Limit | Memory Request | Memory Limit |
|---|---|---|---|---|
| auth-service | 100m | 250m | 64Mi | 128Mi |
| user-service | 100m | 250m | 64Mi | 128Mi |
| post-service | 100m | 250m | 64Mi | 128Mi |
| notification-service | 100m | 250m | 64Mi | 128Mi |

### Self-healing
Delete a pod and Kubernetes automatically creates a replacement:
```bash
kubectl delete pod <pod-name>
kubectl get pods   # New pod appears within ~44 seconds
```

### Secrets
JWT secret stored as a Kubernetes Secret — never hardcoded:
```yaml
env:
  - name: JWT_SECRET
    valueFrom:
      secretKeyRef:
        name: app-secrets
        key: jwt-secret
```

---

## 🛠️ Tech Stack

- **Runtime:** Node.js 18 (Alpine)
- **Framework:** Express.js
- **Auth:** JWT (jsonwebtoken + bcryptjs)
- **Containerization:** Docker + Docker Compose
- **Orchestration:** Kubernetes (Minikube)
- **Protocol:** REST

---

## 📝 Lessons Learned

- **Health probes are essential** — without them Kubernetes routes traffic to pods that aren't ready
- **Pre-pull large images** — pulling during `minikube start` caused WSL2 crashes; pulling manually first solved it
- **Environment variables for service URLs** — same Docker images work in both Compose and K8s by changing only env vars
- **Async notifications** — notification calls use `.catch(() => {})` so a notification failure never blocks post creation
- **`imagePullPolicy: Never`** — required when using Minikube's local Docker daemon

---

## 👤 Author

**Hargun Preet**  
GitHub: [@Hargun-Preet](https://github.com/Hargun-Preet)

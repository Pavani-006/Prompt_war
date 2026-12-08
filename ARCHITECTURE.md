# Findora AI — Architecture & System Design (Phase 1)

## 1. Overview
**Findora AI** ("The Lost & Found Detective") is a full-stack, multimodal AI-powered Lost & Found platform built with **React + Vite + Tailwind CSS** on the frontend, **Python FastAPI** on the backend, and **Google Cloud / Firebase** services (**Firebase Auth**, **Cloud Firestore**, **Firebase Storage**, **Gemini API**, **Google Cloud Run**).

## 2. High-Level Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                         React + Vite SPA                             │
│  Dark Navy & Violet SaaS UI • Tailwind CSS • Firebase Web Auth SDK   │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ HTTPS REST (/api/*) + Bearer ID Token
┌───────────────────────────────▼──────────────────────────────────────┐
│                      FastAPI Backend (Cloud Run)                     │
│                                                                      │
│  ┌─────────────┐  ┌──────────────────┐  ┌─────────────────────────┐  │
│  │ Auth & RBAC │  │ Validation/Sec   │  │ Static SPA Server (dist)│  │
│  └──────┬──────┘  └────────┬─────────┘  └─────────────────────────┘  │
│         │                  │                                         │
│  ┌──────▼──────────────────▼──────────────────────────────────────┐  │
│  │                    Agentic Workflow Engine                     │  │
│  │  1.Submitted → 2.AI Analysis → 3.Matching → 4.Verification →   │  │
│  │  5.Notification → 6.Admin Review → 7.Recovery Confirmation     │  │
│  └───┬──────────────────┬───────────────────┬──────────────────┬──┘  │
│      │                  │                   │                  │     │
│  ┌───▼───────┐   ┌──────▼──────┐    ┌───────▼──────┐    ┌──────▼───┐ │
│  │ Gemini AI │   │  Modular    │    │ Verification │    │  Notify  │ │
│  │ Multimodal│   │  Matcher    │    │    Agent     │    │  Service │ │
│  └─────┬─────┘   └──────┬──────┘    └───────┬──────┘    └──────┬───┘ │
└────────┼────────────────┼───────────────────┼──────────────────┼─────┘
         │                │                   │                  │
┌────────▼────────────────▼───────────────────▼──────────────────▼─────┐
│                 Google Cloud & Firebase Services                     │
│  • Gemini API (google-genai)   • Cloud Firestore (persistence)       │
│  • Firebase Storage (images)   • Firebase Auth (identity)            │
│  (With transparent SQLite/local storage/heuristic fallbacks if       │
│   cloud credentials are absent during local evaluation)              │
└──────────────────────────────────────────────────────────────────────┘
```

## 3. Core Guarantees & Security Controls
1. **No Fake AI or Random Scores**: Every match score is computed deterministically from weighted components (`visual`, `text`, `category`, `location`, `date`), using Gemini multimodal embeddings/attributes when `GEMINI_API_KEY` is present or transparent token/attribute/geo/time heuristics when unavailable.
2. **Private Verification Isolation**: `private_identifying_details` and generated expected answers are stripped from all public item endpoints and claimant verification views. Only item owners/finders (for their own submitted secret) and Admins reviewing flagged cases see private verification criteria.
3. **Human-in-the-Loop Ownership**: AI confidence never auto-approves ownership. Claimants must pass verification questions; uncertain or conflicting cases are routed to the Admin Review queue.
4. **Honest Service Connectivity**: `/api/health` and UI status banners accurately report whether Firebase Auth, Firestore, Storage, and Gemini are `connected` or running in `local_fallback` mode.
5. **Sample Data Separation**: Demo records carry `is_sample: true` and are clearly badged; sample matches are isolated from real user reports.

# 0005. Cloudflare Pages for hosting

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The original plan was Vercel's free Hobby plan. Vercel's terms restrict the Hobby plan to
**non-commercial, personal use**, and a real-estate catalog for a business is commercial use.
We need free hosting that allows commercial use, has a global CDN, and supports deploy hooks.

## Decision

We will host the static build on **Cloudflare Pages (Free plan)**, connected to the GitHub
repository. Builds run with Bun. Rebuilds are triggered through a Cloudflare Pages
**Deploy Hook**. Security headers are declared in `public/_headers`.

## Alternatives considered

- **Vercel Hobby**: excellent DX, but not allowed for commercial use.
- **Netlify Free**: viable; lower bandwidth allowance (100 GB/month) than Cloudflare's
  unlimited static bandwidth.
- **GitHub Pages**: no deploy hooks or custom headers.

## Consequences

- Unlimited static bandwidth and requests, commercial use allowed.
- 500 builds/month on the free plan: enough for one build per admin save.
- Max 20 000 files per deployment (relevant for mirrored images; see ADR 0008).
- The site output is plain static files, so moving to another host is trivial.

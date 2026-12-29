---
title: Install
description: There is no download yet. If you know the command line, you can build the app from its code.
status: testing
---

There is **no download yet**. If you are a beginner, please wait a little. We will put easy steps here after we have followed them ourselves on a real Windows computer and a real Linux computer.

While you wait, read [the journey](../../journey/) or [Choosing an engine](../../make/engines/).

## For people who know the command line

You can build the app from its code. We have done this on Linux only.

**You need:**

- Git
- [Node.js](https://nodejs.org/) 24 or newer
- [pnpm](https://pnpm.io/) 11

**Then run:**

```sh
git clone https://github.com/tedsimonian/heygm.git
cd heygm
pnpm install
pnpm build
```

**What we saw:** these steps finished, and the built app opened to its welcome screen.

**What we have not tried:**

- signing in to an AI and giving it a real task
- Windows
- starting it with `pnpm dev`, which the project's README suggests

## What you will need later

- A Windows, Mac or Linux computer.
- An AI to do the work. This can be a subscription you already pay for, or AI that runs on your own computer.
- An idea is nice to have. You don't need one.

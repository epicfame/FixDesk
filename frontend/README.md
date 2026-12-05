# frontend/

This folder is intentionally empty — **this is where you build FixDesk with Next.js.**

First step (from the repo root):

```bash
# delete this README first, because create-next-app needs an empty folder
rm frontend/README.md
npx create-next-app@latest frontend --ts --eslint --tailwind --app --src-dir --import-alias "@/*" --turbopack
```

Continue with the full guide in [`../docs/03-tech-stack.md`](../docs/03-tech-stack.md) §4, then ticket **FE-001** in [`../docs/06-backlog.md`](../docs/06-backlog.md).

When you're done, replace this README with your own documentation:
- How to run it
- Technical decisions & trade-offs (e.g. token storage, SSR vs CSR)
- Screenshots (desktop, mobile, dark mode)
- What you'd improve with more time

# Copilot Repository Instructions — Frontend

**Extends:** Workspace-level instructions at `../.github/copilot-instructions.md`  
**References:** `.quality/LOGIC_REGISTRY.md`, `.quality/CODEBASE_GRAPH.md`

---

## Project Overview

This is the **frontend** of the CR RAG Chatbot — a React 19 application providing:
- Chat interface with AI agents (Confluence RAG, SQL, MCP)
- MJE Analytics Dashboard (17+ visualization cards)
- ATR Analytics Dashboard (4 tabs, 20+ cards)
- Authentication (login, signup)

## Repository Structure

```
src/
├── pages/           # Route-level components (Home, MJEDashboard, etc.)
├── components/      # Reusable UI components
│   ├── mje/         # MJE dashboard cards
│   ├── atr/         # ATR dashboard components
│   └── (shared)     # TopNavbar, LeftSidebar, ChatWindow, etc.
├── stores/          # Zustand state management
├── services/        # API client functions (Axios)
├── types/           # TypeScript interfaces
└── App.tsx          # Route configuration
public/              # Static assets
```

---

## Frontend-Specific Rules

### State Management

1. **Zustand is the single source of truth:** One store per domain (`authStore`, `conversationStore`, `mjeFilterStore`).

2. **No prop drilling > 2 levels:** If you need to pass data deeper, use a store or context.

3. **Store → Page → Component:** Stores hold state. Pages read from stores and pass to components as props. Components never directly access stores.

4. **Drilldown URL reconstruction:** Drilldown pages (MJEDrilldown, ATRDrilldown) reconstruct filters from URL params using the same parsing logic the filter stores use.

### Component Patterns

1. **Dashboard page owns `effectiveFilters`:** The dashboard page computes filters from the store, then passes them to each card as props.

2. **Cards don't fetch their own filters:** Cards receive `filters` prop and `onDrilldown` callback. They don't call store getters.

3. **Drilldown handler pattern:**
   ```tsx
   const handleDrilldown = (field: string, value: string) => {
       const params = new URLSearchParams();
       // Encode current filters + drilldown field
       navigate(`/dashboard/mje/drilldown?${params}`);
   };
   ```

4. **Loading states:** Each card manages its own loading state. No global loading indicator.

### React Best Practices

1. **No `useEffect` for derived state:** Use `useMemo` or inline computation.

2. **No inline objects in JSX props:** Causes unnecessary re-renders.
   ```tsx
   // BAD
   <Card style={{ margin: 10 }} />
   
   // GOOD
   const cardStyle = useMemo(() => ({ margin: 10 }), []);
   <Card style={cardStyle} />
   ```

3. **Memoize callbacks passed to children:**
   ```tsx
   const handleClick = useCallback(() => { ... }, [deps]);
   ```

4. **Use `key` properly:** Never use array index for dynamic lists.

### MJE ↔ ATR Symmetry

1. **Component structure must mirror:** If MJE has `KPISummaryCard.tsx`, ATR should have an equivalent.

2. **API service structure must mirror:** `mjeAnalyticsApi.ts` pattern = `atrAnalyticsApi.ts` pattern.

3. **Filter dropdown pattern must match:** Same multi-select behavior, same clear button, same styling.

### Navigation

1. **All paths must exist in App.tsx:** Every `navigate()` call must target a defined route.

2. **Use route constants:** Prefer importing paths from a central location over magic strings.

---

## Key Rules for All Copilot Agents

### Security Boundaries

1. **No secret exposure** — never include API keys, tokens, or credentials in code
2. **Environment variables only via `import.meta.env`**
3. **No direct DOM manipulation** — use React state/refs

### Code Standards

- All source code is TypeScript (strict mode)
- Tailwind CSS for styling (no inline styles except when necessary)
- Follow existing component patterns
- Do not introduce new dependencies without explicit approval

### Agent Coordination

- Each agent in `.github/agents/` has a specific, scoped role
- Agents must NOT exceed their declared permissions
- When in doubt, ask — do not assume permissions

---

## Quick Reference

### Common Commands

```bash
npm run dev          # Start Vite dev server (port 5173)
npm run build        # TypeScript check + Vite build
npm run lint         # ESLint check
npm run preview      # Preview production build (port 4173)
```

### Environment

```
VITE_API_URL=http://localhost:3001   # Backend API base URL
```

### Key Files

| Purpose | File |
|---------|------|
| App entry | `src/App.tsx` |
| Route config | `src/App.tsx` (Routes) |
| Auth state | `src/stores/authStore.ts` |
| MJE filters | `src/stores/mjeFilterStore.ts` |
| Chat state | `src/stores/conversationStore.ts` |
| API client base | `src/services/api.ts` |
| MJE API | `src/services/mjeAnalyticsApi.ts` |
| ATR API | `src/services/atrAnalyticsApi.ts` |

### Component File Limits

- Components: < 150 lines (extract hooks/utils if larger)
- Pages: < 300 lines
- API service files: < 200 lines

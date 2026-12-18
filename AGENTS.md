# Project Engineering Rules

Follow these rules across all workspaces (`backend/`, `admin-web/`, `mobile/`):

1. **Remove Dead & Unwanted Code on Feature Removal**
   - Whenever functionality is removed or replaced, remove all dead or unused code associated with it unless explicitly instructed to keep it.
   - This includes unused API endpoints, services, UI components, modals, styles, TypeScript types, translation keys, helper functions, imports, and database schema tables, columns, or migrations.

2. **Folder & File Structure**
   - Keep a clean, predictable, domain-oriented folder and file structure matching each project's conventions (`backend/src/<module>/`, `admin-web/src/components/`, `mobile/src/features/<role>/`).
   - Do not leave temporary, duplicate, or stray files in the repository.

3. **Code Splitting & Reusability**
   - Keep components, services, and functions small, focused, and single-purpose. Split large UI pages into well-named child components/modals and extract shared logic into reusable helpers rather than duplicating code.

4. **Formatting, Linting & Type-Checking**
   - Follow consistent formatting (respecting `.editorconfig` and existing project style).
   - Resolve all lint warnings/errors, unused variables, and TypeScript errors before completing a task.
   - Run type-checks and builds across every modified workspace (`backend`, `admin-web`, `mobile`) after final edits.

5. **Performance Optimization**
   - Optimize code across backend, database, web, and mobile to keep the app fast and responsive:
     - **Backend & Database**: Select only needed columns, avoid N+1 queries, add/use appropriate indexes and query limits/pagination for growing tables, and avoid unnecessary round-trips.
     - **Web & Mobile**: Avoid redundant API calls and unnecessary re-renders, memoize expensive derived data (`useMemo`/`useCallback`) where helpful, lazy-load heavy screens/bundles when appropriate, and always clean up timers, listeners, and subscriptions on unmount.

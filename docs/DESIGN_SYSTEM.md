# Dung Life — Everyday Studio

Reference: [UI Libraries for Claude Code (Ban the AI Look)](https://www.youtube.com/watch?v=zsCGS-Yzjnw).

Use warm paper surfaces, forest green actions, sage accents, editorial serif page headings, compact legible controls, and generous spacing. Keep decorative motion in the home intention panel; respect reduced-motion preferences. Every feature shares the same tokens and component system.

## Library map

| Video resource | Integration |
| --- | --- |
| shadcn/ui | Source-owned Button, tailored to this design system |
| Base UI | Accessible practice-chart tooltip |
| Radix | Entry dialogs and command-search modal; focus management and dismissal |
| Sonner | Confirmed successful-save notifications |
| Vaul | Mobile workspace navigation drawer |
| cmdk | Searchable navigation and quick actions; Ctrl/Cmd K |
| NumberFlow | Live learning minutes, habit percentage and milestone counts |
| Beautiful UI | Adapted PromptBar for the real Groq planner; demo-only dictation/model controls removed |
| Rare UI | AiStatus displays actual planner request/setup state |
| Magic UI | DotPattern in the home intention panel |
| 21st.dev | Kokonut UI Toolbar selection-plate pattern adapted into labelled section navigation |
| Aceternity UI | Spotlight visual reference, independently implemented in GardenSpotlight because its registry returned HTTP 403; no upstream component is claimed |
| pick-ui-library | Library-selection principle followed; this is an agent guide, not a runtime library or installed skill |

[Beautiful UI](https://www.beautifului.dev/) source: Shane Levine's MIT repository. [Rare UI](https://rareui.com) by Swami Malode, MIT + Commons Clause + Attribution; see `licenses/rare-ui.txt`. [Kokonut UI on 21st.dev](https://21st.dev/community/kokonutd), by Dorian Baffier; MIT source from kokonut-labs/kokonutui. Source-owned components include their upstream license texts in `docs/licenses/`. Package libraries retain their licenses in their packages.

The app keeps its existing authentication, data model, save revision checking, planner rules, Google Calendar integration, and Groq backend. No data migration is required. Reduced-motion settings suppress decorative transitions. Browser-only demo entries do not modify account data.

## Future changes

Choose a component for a real interaction; do not add unused dependencies. Keep source adaptations small and document upstream provenance. Do not add demo controls that imply unsupported actions. Keep the same visual tokens across study, health, money, planner, and account screens. Test responsive navigation, keyboard search, focus restoration, validation, and save failures.

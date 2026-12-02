# 015: Next without a total
Date: 2 December 2026
Spec: 04-search-directory (Requirement 5, 20.5)
## Context
A results page needs to know whether a next page exists. `search_directory` returns the rows of one page and no total count. Adding a total would change a function that other work depends on, and counting every match costs a second pass over the directory.
## Decision
- The function returns no total, and the App does not ask for one.
- The App asks for exactly 20 rows (`PAGE_SIZE`) at offset `(page - 1) * 20`.
- **Next shows on a full page**: `nextHref` is set only when exactly 20 rows came back and the page is below the cap of 50.
- **Previous shows** whenever the page is above 1.
- **The empty page.** When the total is an exact multiple of 20, Next on the last full page leads to an empty page. It shows "No more results." and a Previous link. The page state is `beyond`.
- **Why not ask for 21 rows.** Fetching a 21st row would show whether a next page exists, but the function records an appearance for every row it returns. The 21st profile would be counted as shown to a visitor who never saw it. That count feeds a notification, so it would be false.
- The parser maps any page outside 1 to 50 (zero, negative, fractional, text, 51) to page 1, so a visitor cannot ask for a page the cap forbids. The database rejects an offset beyond its own limit with `search.bad_page`, which the page shows as "That page of results is not available" with a link to page 1.
## Consequences
- One visitor in a few, on a total that is an exact multiple of 20, presses Next and sees an empty page. This is accepted and has a clear way back.
- Appearance counts stay true: only profiles on the visible page are counted.
- The page cannot say "page 2 of 5" or "1,204 results". The count line shows only the rows on this page.
- If a later spec adds a total to the function, Next can be decided exactly and the `beyond` state can go. That change must update this record.

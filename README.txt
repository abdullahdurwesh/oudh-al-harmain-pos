OUDH AL HARMAIN - SHOP POS

PACKAGE CONTENTS
- index.html: application layout
- style.css: desktop and mobile styling
- app.js: Supabase connection and POS application logic
- returns_stock_safe_fix.sql: safe replacement for the return-processing RPC
- realtime_publication.sql: enables Supabase Realtime on the POS tables (when publication exists)
- supabase_additive_migration.sql: receipt cashier/customer fields from the earlier receipt update

INSTALLATION
1. Extract this ZIP into a new folder.
2. Open the extracted folder in VS Code.
3. Keep index.html, style.css and app.js together in the same folder.
4. In the SAME Supabase project used by this POS, run the SQL files in this order:
   a. supabase_additive_migration.sql (only if not already run)
   b. returns_stock_safe_fix.sql
   c. realtime_publication.sql
5. Open index.html with VS Code Live Server.
6. Sign in with your existing Supabase user account.

MODULES IN THIS BUILD
- Existing Dashboard, Billing/POS, Products, Categories, Sales History, Stock Management and Purchase Management are retained.
- Customer Management: add/search customers and view linked sale history.
- Returns & Exchanges: Admin-only return processing, 7-day limit, remaining-quantity checks, return history and stock restoration through the existing adjust_product_stock RPC.
- Expenses Management: Admin-only add/edit/delete and expense history/totals.
- Customer phone is stored for history lookup and is not printed on receipts.
- Receipt includes cashier/customer names and the three approved return-policy statements.
- Supabase Realtime listeners refresh relevant screens when supported table changes arrive from another signed-in device.

IMPORTANT NOTES
- Never put a Supabase service_role key in app.js. Keep the publishable/anon key only.
- The return SQL assumes the existing adjust_product_stock(uuid,text,numeric,text) function is present and accepts 'add' as the stock-in type.
- Realtime requires the listed tables to be in the supabase_realtime publication and the signed-in users to have the appropriate SELECT policies.
- Cloud database writes are shared across devices. Live screen updates require Realtime to be enabled; if it is unavailable, refresh the relevant screen.
- This package has been syntax-checked and packaged locally. It has NOT been end-to-end tested against your live Supabase project, so run the included SQL and test with a small test sale before relying on returns in daily operations.

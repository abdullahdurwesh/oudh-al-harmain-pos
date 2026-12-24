-- Enable Supabase Realtime for the tables used by the POS live-sync listener.
-- Safe to run more than once. If the publication does not exist, this block leaves it unchanged.
DO $$
DECLARE
    table_name text;
    target_tables text[] := ARRAY[
        'products', 'categories', 'pos_sales', 'customers',
        'expenses', 'sales_returns'
    ];
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        FOREACH table_name IN ARRAY target_tables LOOP
            IF to_regclass(format('public.%I', table_name)) IS NOT NULL
               AND NOT EXISTS (
                    SELECT 1 FROM pg_publication_tables
                    WHERE pubname = 'supabase_realtime'
                      AND schemaname = 'public'
                      AND tablename = table_name
               ) THEN
                EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', table_name);
            END IF;
        END LOOP;
    ELSE
        RAISE NOTICE 'supabase_realtime publication was not found. Enable Realtime in the Supabase dashboard.';
    END IF;
END;
$$;

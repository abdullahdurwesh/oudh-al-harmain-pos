-- Safe replacement for the returns RPC.
-- It preserves original sales and delegates stock changes to the existing
-- adjust_product_stock() function so the stock_movements schema is not bypassed.

CREATE OR REPLACE FUNCTION public.process_sale_return(
    p_sale_id uuid,
    p_items jsonb,
    p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_role text;
    v_sale record;
    v_return_id bigint;
    v_item jsonb;
    v_sale_item record;
    v_quantity numeric;
    v_already_returned numeric;
    v_line_total numeric;
    v_total numeric := 0;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    SELECT role INTO v_role
    FROM public.profiles
    WHERE id = auth.uid();

    IF lower(coalesce(v_role, '')) <> 'admin' THEN
        RAISE EXCEPTION 'Only administrators can process returns.';
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Select at least one item to return.';
    END IF;

    SELECT id, sale_number, created_at
    INTO v_sale
    FROM public.pos_sales
    WHERE id = p_sale_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Original sale was not found.';
    END IF;

    IF v_sale.created_at < now() - interval '7 days' THEN
        RAISE EXCEPTION 'This sale is outside the 7-day return period.';
    END IF;

    INSERT INTO public.sales_returns (sale_id, total_amount, reason, created_by)
    VALUES (p_sale_id, 0, nullif(trim(p_reason), ''), auth.uid())
    RETURNING id INTO v_return_id;

    FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
    LOOP
        IF nullif(v_item->>'sale_item_id', '') IS NULL THEN
            RAISE EXCEPTION 'A returned sale item is missing its ID.';
        END IF;

        v_quantity := nullif(v_item->>'quantity', '')::numeric;
        IF v_quantity IS NULL OR v_quantity <= 0 THEN
            RAISE EXCEPTION 'Return quantity must be greater than zero.';
        END IF;
        IF v_quantity <> trunc(v_quantity) THEN
            RAISE EXCEPTION 'Return quantity must be a whole number.';
        END IF;

        SELECT id, sale_id, product_id, product_name, unit_price, quantity
        INTO v_sale_item
        FROM public.pos_sale_items
        WHERE id = (v_item->>'sale_item_id')::uuid
          AND sale_id = p_sale_id
        FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Selected item does not belong to this sale.';
        END IF;

        SELECT coalesce(sum(ri.quantity), 0)
        INTO v_already_returned
        FROM public.return_items ri
        JOIN public.sales_returns sr ON sr.id = ri.return_id
        WHERE sr.sale_id = p_sale_id
          AND ri.sale_item_id = v_sale_item.id;

        IF v_already_returned + v_quantity > v_sale_item.quantity THEN
            RAISE EXCEPTION 'Return quantity exceeds the remaining sold quantity for %.', v_sale_item.product_name;
        END IF;

        v_line_total := round(v_quantity * v_sale_item.unit_price, 2);

        -- Reuse the existing stock RPC. This also writes the correct stock movement row.
        PERFORM public.adjust_product_stock(
            v_sale_item.product_id,
            'add',
            v_quantity,
            'Sale return #' || v_return_id
        );

        INSERT INTO public.return_items (
            return_id, sale_item_id, product_id, quantity, unit_price, line_total
        ) VALUES (
            v_return_id, v_sale_item.id, v_sale_item.product_id,
            v_quantity, v_sale_item.unit_price, v_line_total
        );

        v_total := v_total + v_line_total;
    END LOOP;

    UPDATE public.sales_returns
    SET total_amount = round(v_total, 2)
    WHERE id = v_return_id;

    RETURN jsonb_build_object(
        'success', true,
        'return_id', v_return_id,
        'sale_id', p_sale_id,
        'sale_number', v_sale.sale_number,
        'total_amount', round(v_total, 2)
    );
END;
$function$;

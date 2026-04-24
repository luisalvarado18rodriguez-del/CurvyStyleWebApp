CREATE OR REPLACE FUNCTION sales.process_sale(p_data JSON)
RETURNS JSON AS $$
DECLARE
    v_order_id INTEGER;
    v_item JSON;
    v_payment JSON;
    v_user_id INTEGER;
BEGIN
    v_user_id := (p_data->>'userId')::INTEGER;

    -- 1. Create order
    INSERT INTO sales.orders (user_id, subtotal, total, status)
    VALUES (v_user_id, (p_data->>'subtotal')::DECIMAL, (p_data->>'total')::DECIMAL, 'COMPLETED')
    RETURNING id INTO v_order_id;

    -- 2. Process items
    FOR v_item IN SELECT * FROM json_array_elements(p_data->'items')
    LOOP
        -- Insert item
        INSERT INTO sales.order_items (order_id, variant_id, quantity, unit_price, total_price)
        VALUES (v_order_id, (v_item->>'variantId')::INTEGER, (v_item->>'quantity')::INTEGER, (v_item->>'unitPrice')::DECIMAL, (v_item->>'totalPrice')::DECIMAL);

        -- Reduce stock
        UPDATE inventory.product_variants
        SET stock = stock - (v_item->>'quantity')::INTEGER
        WHERE id = (v_item->>'variantId')::INTEGER;

        -- RECORD MOVEMENT (Including unit_price now)
        INSERT INTO inventory.stock_movements (variant_id, user_id, type, quantity, unit_price, reference_id, notes)
        VALUES (
            (v_item->>'variantId')::INTEGER, 
            v_user_id, 
            'SALE', 
            -(v_item->>'quantity')::INTEGER, 
            (v_item->>'unitPrice')::DECIMAL,
            v_order_id, 
            'Venta realizada'
        );
    END LOOP;

    -- 3. Process payments
    FOR v_payment IN SELECT * FROM json_array_elements(p_data->'payments')
    LOOP
        INSERT INTO sales.payments (order_id, method_id, amount, reference)
        VALUES (v_order_id, (v_payment->>'methodId')::INTEGER, (v_payment->>'amount')::DECIMAL, v_payment->>'reference');
    END LOOP;

    RETURN json_build_object('success', true, 'orderId', v_order_id);
END;
$$ LANGUAGE plpgsql;

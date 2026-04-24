-- Function to process a sale atomically
-- Handles order creation, order items, stock reduction, and payment registration
CREATE OR REPLACE FUNCTION sales.process_sale(p_data JSON)
RETURNS JSON AS $$
DECLARE
    v_order_id INTEGER;
    v_item JSON;
    v_payment JSON;
    v_user_id INTEGER;
    v_total DECIMAL(10, 2);
    v_subtotal DECIMAL(10, 2);
    v_discount DECIMAL(10, 2);
    v_notes TEXT;
BEGIN
    -- Extract main data
    v_user_id := (p_data->>'userId')::INTEGER;
    v_subtotal := (p_data->>'subtotal')::DECIMAL;
    v_discount := COALESCE((p_data->>'discount')::DECIMAL, 0);
    v_total := (p_data->>'total')::DECIMAL;
    v_notes := p_data->>'notes';

    -- 1. Create the Order
    INSERT INTO sales.orders (user_id, subtotal, discount, total, notes)
    VALUES (v_user_id, v_subtotal, v_discount, v_total, v_notes)
    RETURNING id INTO v_order_id;

    -- 2. Create Order Items and Update Stock
    FOR v_item IN SELECT * FROM json_array_elements(p_data->'items')
    LOOP
        INSERT INTO sales.order_items (order_id, variant_id, quantity, unit_price, total_price)
        VALUES (
            v_order_id, 
            (v_item->>'variantId')::INTEGER, 
            (v_item->>'quantity')::INTEGER, 
            (v_item->>'unitPrice')::DECIMAL, 
            (v_item->>'totalPrice')::DECIMAL
        );

        -- Update Stock
        UPDATE inventory.product_variants
        SET stock = stock - (v_item->>'quantity')::INTEGER
        WHERE id = (v_item->>'variantId')::INTEGER;
        
        -- Register Stock Movement for audit
        INSERT INTO inventory.inventory_adjustments (variant_id, user_id, quantity_change, reason)
        VALUES (
            (v_item->>'variantId')::INTEGER, 
            v_user_id, 
            -((v_item->>'quantity')::INTEGER), 
            'VENTA #' || v_order_id
        );
    END LOOP;

    -- 3. Register Payment
    FOR v_payment IN SELECT * FROM json_array_elements(p_data->'payments')
    LOOP
        INSERT INTO sales.payments (order_id, method_id, amount, reference)
        VALUES (
            v_order_id, 
            (v_payment->>'methodId')::INTEGER, 
            (v_payment->>'amount')::DECIMAL, 
            v_payment->>'reference'
        );
    END LOOP;

    RETURN json_build_object(
        'success', true,
        'orderId', v_order_id,
        'message', 'Venta procesada exitosamente'
    );
EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object(
        'success', false,
        'message', SQLERRM
    );
END;
$$ LANGUAGE plpgsql;

from app.services.invoice_ocr import parse_invoice_text


def test_parse_invoice_fields_and_line_items():
    text = """
    ACME FOOD SUPPLIERS
    TAX INVOICE
    Invoice No: INV-2026-105
    Invoice Date: 09/12/2026
    Due Date: 19/12/2026
    Item Description Qty Rate Amount
    Tomato 10 KG 40.00 400.00
    Onion 5 KG 30.00 150.00
    Grand Total 550.00
    """
    result = parse_invoice_text(text)

    assert result["supplier_name"] == "ACME FOOD SUPPLIERS"
    assert result["invoice_number"] == "INV-2026-105"
    assert result["invoice_date"] == "2026-12-09"
    assert result["due_date"] == "2026-12-19"
    assert result["total_amount"] == 550.0
    assert len(result["line_items"]) == 2
    assert result["line_items"][0]["quantity"] == 10.0
    assert result["manual_review_required"] is True


def test_parser_marks_missing_fields_for_manual_review():
    result = parse_invoice_text("A supplier document with no structured invoice values")

    assert result["manual_review_required"] is True
    assert result["invoice_number"] is None
    assert result["total_amount"] is None
    assert any("Invoice number" in warning for warning in result["warnings"])



def test_extracts_taxable_amount_and_gst_components():
    text = """
    SAMPLE SUPPLIER
    Invoice No: TAX-100
    Taxable Amount 1000.00
    CGST @ 9% 90.00
    SGST @ 9% 90.00
    GST 18%
    Grand Total 1180.00
    """
    result = parse_invoice_text(text)

    assert result["subtotal"] == 1000.0
    assert result["tax_amount"] == 180.0
    assert result["tax_rate_percent"] == 18.0
    assert result["total_amount"] == 1180.0
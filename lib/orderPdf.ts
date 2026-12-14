import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { DeliveryMethod, OrderRecord } from '@/lib/orders';

export function getDeliveryMethodLabel(method: DeliveryMethod | string): string {
    switch (method) {
        case 'pickup':
            return 'Retiro en local';
        case 'transport':
            return 'Envío por transporte';
        case 'delivery':
        default:
            return 'Envío a domicilio';
    }
}

async function fetchLogoBase64(): Promise<string | null> {
    try {
        const res = await fetch('/logo.jpg');
        if (!res.ok) return null;
        const blob = await res.blob();
        return await new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve((reader.result as string) || null);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
        });
    } catch {
        return null;
    }
}

export async function downloadOrderPdf(order: OrderRecord) {
    const doc = new jsPDF();
    const logoBase64 = await fetchLogoBase64();

    if (logoBase64) {
        doc.addImage(logoBase64, 'JPEG', 14, 12, 18, 18);
    }

    doc.setFontSize(20);
    doc.setTextColor(23, 100, 187);
    doc.text(`Pedido #${order.id} - Distribuidora TyS`, logoBase64 ? 36 : 14, 24);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);

    let currentY = 36;
    const fecha = new Date(order.created_at).toLocaleString('es-AR', {
        dateStyle: 'short',
        timeStyle: 'short',
    });

    const fullName = [order.cliente_nombre, order.cliente_apellido].filter(Boolean).join(' ').trim();

    doc.text(`Fecha: ${fecha}   |   Estado: ${order.estado}`, 14, currentY);
    currentY += 7;
    doc.text(`Cliente: ${fullName}`, 14, currentY);
    currentY += 7;

    if (order.cliente_documento) {
        doc.text(`DNI / CUIL: ${order.cliente_documento}`, 14, currentY);
        currentY += 7;
    }
    doc.text(`Tel: ${order.cliente_telefono}`, 14, currentY);
    currentY += 7;

    if (order.cliente_cuenta) {
        doc.text(`Nº de Cuenta: ${order.cliente_cuenta}`, 14, currentY);
        currentY += 7;
    }

    doc.text(`Entrega: ${getDeliveryMethodLabel(order.metodo_entrega)}`, 14, currentY);
    currentY += 7;

    if (order.direccion) {
        doc.text(`Dirección: ${order.direccion}`, 14, currentY);
        currentY += 7;
    }

    const locationParts = [
        order.localidad,
        order.provincia,
        order.codigo_postal ? `CP ${order.codigo_postal}` : null,
    ].filter(Boolean);

    if (locationParts.length > 0) {
        doc.text(`Ubicación: ${locationParts.join(', ')}`, 14, currentY);
        currentY += 7;
    }

    if (order.transporte) {
        doc.text(`Transporte: ${order.transporte}`, 14, currentY);
        currentY += 7;
    }

    if (order.notas) {
        const splitNotes = doc.splitTextToSize(`Notas: ${order.notas}`, 180);
        doc.text(splitNotes, 14, currentY);
        currentY += splitNotes.length * 6 + 1;
    }

    currentY += 4;

    const tableColumn = ['Producto', 'Cant.', 'Precio Un.', 'Subtotal'];
    const tableRows = (order.pedido_items || []).map((item) => {
        const titleWithNote = item.nota
            ? `${item.producto_nombre}\nNota: ${item.nota}`
            : item.producto_nombre;
        return [
            titleWithNote,
            item.cantidad.toString(),
            `$${Number(item.precio_unitario).toLocaleString('es-AR')}`,
            `$${Number(item.subtotal).toLocaleString('es-AR')}`,
        ];
    });

    const hasDiscount = Number(order.descuento) > 0;
    const tableFoot: string[][] = hasDiscount
        ? [
              ['', '', 'Subtotal:', `$${Number(order.subtotal).toLocaleString('es-AR')}`],
              [
                  '',
                  '',
                  `Descuento${order.cupon_codigo ? ` (${order.cupon_codigo})` : ''}:`,
                  `-$${Number(order.descuento).toLocaleString('es-AR')}`,
              ],
              ['', '', 'Total Final:', `$${Number(order.total).toLocaleString('es-AR')}`],
          ]
        : [['', '', 'Total:', `$${Number(order.total).toLocaleString('es-AR')}`]];

    autoTable(doc, {
        head: [tableColumn],
        body: tableRows,
        startY: currentY,
        theme: 'grid',
        headStyles: { fillColor: [23, 100, 187] },
        styles: { fontSize: 10, cellPadding: 3 },
        foot: tableFoot,
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    });

    const safeName = (fullName || 'Cliente').replace(/\s+/g, '_');
    doc.save(`Pedido_${order.id}_${safeName}.pdf`);
}

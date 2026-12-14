export type OrderStatus = 'Pendiente' | 'Armado' | 'Enviado';

export type DeliveryMethod = 'pickup' | 'delivery' | 'transport';

export interface CreateOrderItemInput {
    id: number;
    title: string;
    price: number;
    quantity: number;
    note?: string;
}

export interface CreateOrderInput {
    customer: {
        firstName: string;
        lastName?: string;
        document?: string;
        phone: string;
        accountNumber?: string;
        address?: string;
        city?: string;
        province?: string;
        postalCode?: string;
        transport?: string;
        notes?: string;
    };
    deliveryMethod: DeliveryMethod;
    items: CreateOrderItemInput[];
    couponCode?: string | null;
}

export interface CreateOrderResult {
    success: boolean;
    orderId?: number;
    createdAt?: string;
    estado?: OrderStatus;
    subtotal?: number;
    discountAmount?: number;
    total?: number;
    message?: string;
}

export interface OrderItemRecord {
    id: number;
    pedido_id: number;
    producto_id: number | null;
    producto_nombre: string;
    precio_unitario: number;
    cantidad: number;
    subtotal: number;
    nota: string | null;
}

export interface OrderRecord {
    id: number;
    created_at: string;
    estado: OrderStatus;
    cliente_nombre: string;
    cliente_apellido: string | null;
    cliente_documento: string | null;
    cliente_telefono: string;
    cliente_cuenta: string | null;
    metodo_entrega: DeliveryMethod;
    direccion: string | null;
    localidad: string | null;
    provincia: string | null;
    codigo_postal: string | null;
    transporte: string | null;
    notas: string | null;
    cupon_codigo: string | null;
    subtotal: number;
    descuento: number;
    total: number;
    pedido_items?: OrderItemRecord[];
}

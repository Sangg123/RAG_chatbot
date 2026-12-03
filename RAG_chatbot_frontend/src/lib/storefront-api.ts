const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface StorefrontProduct {
    id: string;
    name: string;
    description: string;
    category: string;
    price: number;
    emoji: string;
    badge: string | null;
}

export interface StorefrontCustomer {
    id: string;
    username: string;
    email: string;
    role: string;
    is_active: boolean;
}

export interface StorefrontOrderItem {
    product_name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
}

export interface StorefrontOrder {
    order_code: string;
    user_id: string;
    customer_username: string;
    customer_name: string;
    customer_phone: string;
    shipping_address: string;
    status: string;
    status_label: string;
    payment_method: string | null;
    payment_status: string | null;
    payment_status_label: string | null;
    items: StorefrontOrderItem[];
    item_count: number;
    subtotal: number;
    shipping_fee: number;
    total_amount: number;
    currency: string;
    ordered_at: string;
    estimated_delivery: string | null;
    note: string | null;
}

export interface StorefrontOrderPayload {
    user_id: string;
    customer_name: string;
    customer_phone: string;
    shipping_address: string;
    payment_method: "COD" | "BANK_TRANSFER";
    note?: string;
    items: { product_id: string; quantity: number }[];
}

async function storefrontFetch<T>(
    path: string,
    init?: RequestInit,
): Promise<T> {
    const headers = new Headers(init?.headers ?? {});
    if (init?.body && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    let res: Response;
    try {
        res = await fetch(`${API_URL}${path}`, { ...init, headers });
    } catch {
        throw new Error(
            "Không kết nối được backend. Kiểm tra API đang chạy và NEXT_PUBLIC_API_URL.",
        );
    }
    if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const detail = Array.isArray(body.detail)
            ? body.detail
                  .map((item: { msg?: string }) => item.msg)
                  .filter(Boolean)
                  .join("; ")
            : body.detail;
        throw new Error(detail || `Yêu cầu thất bại (${res.status})`);
    }
    if (res.status === 204) {
        return undefined as T;
    }
    return res.json() as Promise<T>;
}

export function fetchStorefrontProducts() {
    return storefrontFetch<StorefrontProduct[]>("/storefront/products");
}

export function fetchStorefrontCustomers(search?: string) {
    const params = new URLSearchParams();
    if (search?.trim()) {
        params.set("search", search.trim());
    }
    const query = params.toString();
    return storefrontFetch<StorefrontCustomer[]>(
        `/storefront/customers${query ? `?${query}` : ""}`,
    );
}

export function createStorefrontOrder(payload: StorefrontOrderPayload) {
    return storefrontFetch<StorefrontOrder>("/storefront/orders", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

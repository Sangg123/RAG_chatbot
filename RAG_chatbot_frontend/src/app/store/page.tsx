"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    ArrowRight,
    Check,
    CheckCircle2,
    ChevronRight,
    Copy,
    CreditCard,
    LoaderCircle,
    MapPin,
    Minus,
    Package,
    Phone,
    Plus,
    Search,
    ShieldCheck,
    ShoppingBag,
    ShoppingCart,
    Sparkles,
    Store,
    Trash2,
    Truck,
    UserRound,
    Users,
    Wallet,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    createStorefrontOrder,
    fetchStorefrontCustomers,
    fetchStorefrontProducts,
    type StorefrontCustomer,
    type StorefrontOrder,
    type StorefrontProduct,
} from "@/lib/storefront-api";
import { cn, formatCurrency } from "@/lib/utils";

const FREE_SHIPPING_THRESHOLD = 500_000;
const SHIPPING_FEE = 30_000;

const PRODUCT_ACCENTS = [
    "from-amber-100 via-orange-50 to-rose-50",
    "from-sky-100 via-cyan-50 to-blue-50",
    "from-violet-100 via-fuchsia-50 to-pink-50",
    "from-emerald-100 via-teal-50 to-cyan-50",
    "from-rose-100 via-pink-50 to-orange-50",
    "from-indigo-100 via-blue-50 to-sky-50",
];

const ROLE_LABELS: Record<string, string> = {
    admin: "Admin",
    staff: "Nhân viên",
    user: "Khách hàng",
    guest: "Khách",
};

const PAYMENT_LABELS: Record<string, string> = {
    COD: "Thanh toán khi nhận hàng",
    BANK_TRANSFER: "Chuyển khoản ngân hàng",
};

type CartLine = {
    product: StorefrontProduct;
    quantity: number;
};

function initials(value: string) {
    return value.trim().slice(0, 2).toUpperCase() || "KH";
}

function scrollToId(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function formatDateTime(value: string | null) {
    if (!value) return "—";
    return new Date(value).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function StoreHeader() {
    return (
        <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
                <Link href="/store" className="flex items-center gap-2.5">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/30">
                        <Store className="size-5" />
                    </span>
                    <span className="flex flex-col leading-tight">
                        <span className="text-sm font-bold text-foreground">
                            RAG Mart
                        </span>
                        <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                            Mini store demo
                        </span>
                    </span>
                </Link>

                <nav className="flex items-center gap-2">
                    <Link
                        href="/"
                        className={cn(
                            buttonVariants({ variant: "ghost", size: "sm" }),
                            "max-sm:hidden",
                        )}
                    >
                        Trang chủ
                    </Link>
                    <Link
                        href="/login?redirect=/chat"
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                        Đăng nhập
                    </Link>
                </nav>
            </div>
        </header>
    );
}

function StepHeading({
    step,
    title,
    description,
}: {
    step: string;
    title: string;
    description: string;
}) {
    return (
        <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                {step}
            </span>
            <div>
                <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                    {title}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            </div>
        </div>
    );
}

function Field({
    label,
    htmlFor,
    hint,
    children,
}: {
    label: string;
    htmlFor: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3">
                <label
                    htmlFor={htmlFor}
                    className="text-sm font-medium text-foreground"
                >
                    {label}
                </label>
                {hint && (
                    <span className="text-[11px] text-muted-foreground">{hint}</span>
                )}
            </div>
            {children}
        </div>
    );
}

function Totals({
    subtotal,
    shippingFee,
    total,
}: {
    subtotal: number;
    shippingFee: number;
    total: number;
}) {
    return (
        <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-4 text-muted-foreground">
                <span>Tạm tính</span>
                <span className="font-medium text-foreground">
                    {formatCurrency(subtotal)}
                </span>
            </div>
            <div className="flex items-center justify-between gap-4 text-muted-foreground">
                <span>Phí vận chuyển</span>
                <span
                    className={cn(
                        "font-medium",
                        shippingFee === 0 ? "text-emerald-600" : "text-foreground",
                    )}
                >
                    {shippingFee === 0 ? "Miễn phí" : formatCurrency(shippingFee)}
                </span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-border pt-3 text-base font-semibold text-foreground">
                <span>Tổng cộng</span>
                <span>{formatCurrency(total)}</span>
            </div>
        </div>
    );
}

function OrderSuccess({
    order,
    onNewOrder,
}: {
    order: StorefrontOrder;
    onNewOrder: () => void;
}) {
    const [copied, setCopied] = useState(false);

    const copyCode = async () => {
        try {
            await navigator.clipboard.writeText(order.order_code);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            // Clipboard có thể bị chặn; người dùng vẫn đọc được mã trên màn hình.
        }
    };

    return (
        <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl shadow-primary/5">
                <div className="relative overflow-hidden bg-linear-to-br from-emerald-50 via-card to-primary/5 px-6 py-10 text-center sm:px-10">
                    <div className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-emerald-200/40 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-24 -left-16 size-56 rounded-full bg-primary/10 blur-3xl" />
                    <div className="relative">
                        <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/25">
                            <CheckCircle2 className="size-8" />
                        </span>
                        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
                            Đặt hàng thành công
                        </p>
                        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
                            Đơn của bạn đã được ghi nhận
                        </h1>
                        <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                            Đơn đã được lưu vào cơ sở dữ liệu và gắn với tài khoản{" "}
                            <strong className="text-foreground">
                                {order.customer_username}
                            </strong>
                            . Đăng nhập đúng tài khoản này để chatbot tra cứu đơn.
                        </p>

                        <div className="mx-auto mt-6 flex max-w-sm items-center gap-2 rounded-2xl border border-border bg-background p-2 shadow-sm">
                            <div className="flex-1 px-3 text-left">
                                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                                    Mã đơn hàng
                                </div>
                                <div className="font-mono text-2xl font-bold tracking-wide text-foreground">
                                    {order.order_code}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={copyCode}
                                className={cn(
                                    buttonVariants({ variant: "outline", size: "sm" }),
                                    "gap-1.5",
                                )}
                            >
                                {copied ? (
                                    <Check className="size-3.5 text-emerald-600" />
                                ) : (
                                    <Copy className="size-3.5" />
                                )}
                                {copied ? "Đã chép" : "Sao chép"}
                            </button>
                        </div>
                    </div>
                </div>

                <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.1fr_0.9fr]">
                    <div className="space-y-5">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <h2 className="text-base font-semibold text-foreground">
                                    Chi tiết đơn hàng
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    Đặt lúc {formatDateTime(order.ordered_at)}
                                </p>
                            </div>
                            <Badge
                                variant="secondary"
                                className="rounded-full bg-amber-100 text-amber-800"
                            >
                                {order.status_label}
                            </Badge>
                        </div>

                        <div className="space-y-3 rounded-2xl border border-border bg-muted/20 p-4">
                            {order.items.map((item) => (
                                <div
                                    key={item.product_name}
                                    className="flex items-start justify-between gap-4 text-sm"
                                >
                                    <div className="min-w-0">
                                        <div className="font-medium text-foreground">
                                            {item.product_name}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {item.quantity} × {formatCurrency(item.unit_price)}
                                        </div>
                                    </div>
                                    <div className="shrink-0 font-medium text-foreground">
                                        {formatCurrency(item.line_total)}
                                    </div>
                                </div>
                            ))}
                            <div className="border-t border-border pt-3">
                                <Totals
                                    subtotal={order.subtotal}
                                    shippingFee={order.shipping_fee}
                                    total={order.total_amount}
                                />
                            </div>
                        </div>

                        <div className="grid gap-3 text-sm sm:grid-cols-2">
                            <div className="rounded-xl border border-border p-3">
                                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                                    <UserRound className="size-3.5" />
                                    Người nhận
                                </div>
                                <div className="mt-1 font-medium text-foreground">
                                    {order.customer_name}
                                </div>
                                <div className="text-muted-foreground">
                                    {order.customer_phone}
                                </div>
                            </div>
                            <div className="rounded-xl border border-border p-3">
                                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                                    <Truck className="size-3.5" />
                                    Dự kiến giao
                                </div>
                                <div className="mt-1 font-medium text-foreground">
                                    {formatDateTime(order.estimated_delivery)}
                                </div>
                                <div className="text-muted-foreground">
                                    {PAYMENT_LABELS[order.payment_method ?? ""] ??
                                        order.payment_method ??
                                        "—"}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
                            <MapPin className="mt-0.5 size-3.5 shrink-0" />
                            {order.shipping_address}
                        </div>
                    </div>

                    <aside className="rounded-2xl border border-primary/15 bg-primary/5 p-5">
                        <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                            <Sparkles className="size-4" />
                            Thử tra cứu bằng chatbot
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            Đơn đã sẵn sàng để test tool calling. Đăng nhập bằng
                            tài khoản{" "}
                            <strong className="text-foreground">
                                {order.customer_username}
                            </strong>{" "}
                            rồi hỏi chatbot:
                        </p>
                        <div className="mt-4 space-y-2">
                            <div className="rounded-xl border border-border bg-card px-3 py-2 font-mono text-xs text-foreground">
                                Đơn {order.order_code} đang ở đâu?
                            </div>
                            <div className="rounded-xl border border-border bg-card px-3 py-2 font-mono text-xs text-foreground">
                                SĐT {order.customer_phone} có đơn nào chưa giao?
                            </div>
                        </div>
                        <div className="mt-5 space-y-2">
                            <Link
                                href="/login?redirect=/chat"
                                className={cn(
                                    buttonVariants({ size: "lg" }),
                                    "h-10 w-full",
                                )}
                            >
                                Đăng nhập để tra cứu
                                <ArrowRight className="size-4" />
                            </Link>
                            <button
                                type="button"
                                onClick={onNewOrder}
                                className={cn(
                                    buttonVariants({
                                        variant: "outline",
                                        size: "lg",
                                    }),
                                    "h-10 w-full",
                                )}
                            >
                                Mua đơn khác
                            </button>
                        </div>
                        <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
                            Chatbot chỉ tra cứu đơn thuộc tài khoản đang đăng nhập.
                        </p>
                    </aside>
                </div>
            </div>
        </main>
    );
}

export default function StorePage() {
    const [products, setProducts] = useState<StorefrontProduct[]>([]);
    const [customers, setCustomers] = useState<StorefrontCustomer[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    const [customerSearch, setCustomerSearch] = useState("");
    const [selectedCustomerId, setSelectedCustomerId] = useState("");
    const [category, setCategory] = useState("Tất cả");
    const [cart, setCart] = useState<Record<string, number>>({});

    const [customerName, setCustomerName] = useState("");
    const [phone, setPhone] = useState("");
    const [address, setAddress] = useState("");
    const [paymentMethod, setPaymentMethod] = useState<"COD" | "BANK_TRANSFER">(
        "COD",
    );
    const [note, setNote] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState("");
    const [createdOrder, setCreatedOrder] = useState<StorefrontOrder | null>(
        null,
    );

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setLoadError("");

        Promise.all([fetchStorefrontProducts(), fetchStorefrontCustomers()])
            .then(([productData, customerData]) => {
                if (cancelled) return;
                setProducts(productData);
                setCustomers(customerData);
            })
            .catch((error: unknown) => {
                if (cancelled) return;
                setLoadError(
                    error instanceof Error
                        ? error.message
                        : "Không tải được dữ liệu cửa hàng.",
                );
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [reloadKey]);

    const selectedCustomer = useMemo(
        () => customers.find((customer) => customer.id === selectedCustomerId),
        [customers, selectedCustomerId],
    );

    const categories = useMemo(
        () => ["Tất cả", ...Array.from(new Set(products.map((item) => item.category)))],
        [products],
    );

    const filteredCustomers = useMemo(() => {
        const query = customerSearch.trim().toLowerCase();
        if (!query) return customers;
        return customers.filter(
            (customer) =>
                customer.username.toLowerCase().includes(query) ||
                customer.email.toLowerCase().includes(query),
        );
    }, [customerSearch, customers]);

    const visibleProducts = useMemo(
        () =>
            category === "Tất cả"
                ? products
                : products.filter((item) => item.category === category),
        [category, products],
    );

    const cartLines = useMemo<CartLine[]>(
        () =>
            products
                .filter((product) => (cart[product.id] ?? 0) > 0)
                .map((product) => ({
                    product,
                    quantity: cart[product.id] ?? 0,
                })),
        [cart, products],
    );

    const cartCount = cartLines.reduce((total, line) => total + line.quantity, 0);
    const subtotal = cartLines.reduce(
        (total, line) => total + line.product.price * line.quantity,
        0,
    );
    const shippingFee =
        subtotal > 0 && subtotal < FREE_SHIPPING_THRESHOLD ? SHIPPING_FEE : 0;
    const total = subtotal + shippingFee;
    const remainingForFreeShipping = Math.max(
        0,
        FREE_SHIPPING_THRESHOLD - subtotal,
    );

    const addToCart = (productId: string) => {
        setCart((current) => ({
            ...current,
            [productId]: Math.min((current[productId] ?? 0) + 1, 99),
        }));
    };

    const decreaseFromCart = (productId: string) => {
        setCart((current) => {
            const quantity = (current[productId] ?? 0) - 1;
            const next = { ...current };
            if (quantity <= 0) {
                delete next[productId];
            } else {
                next[productId] = quantity;
            }
            return next;
        });
    };

    const removeFromCart = (productId: string) => {
        setCart((current) => {
            const next = { ...current };
            delete next[productId];
            return next;
        });
    };

    const selectCustomer = (customer: StorefrontCustomer) => {
        setSelectedCustomerId(customer.id);
        setCustomerName(customer.username);
    };

    const fillSampleInfo = () => {
        setPhone((current) => current || "0901234567");
        setAddress(
            (current) =>
                current || "123 Nguyễn Trãi, Quận 1, TP. Hồ Chí Minh",
        );
    };

    const resetAfterOrder = () => {
        setCreatedOrder(null);
        setCart({});
        setPhone("");
        setAddress("");
        setNote("");
        setPaymentMethod("COD");
        setSubmitError("");
        setCustomerName(selectedCustomer?.username ?? "");
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleCheckout = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setSubmitError("");

        if (!selectedCustomer) {
            setSubmitError("Vui lòng chọn tài khoản khách hàng ở bước 1.");
            scrollToId("customer");
            return;
        }
        if (cartLines.length === 0) {
            setSubmitError("Giỏ hàng đang trống. Hãy chọn ít nhất một sản phẩm.");
            scrollToId("catalog");
            return;
        }

        let normalizedPhone = phone.replace(/[^\d+]/g, "");
        if (normalizedPhone.startsWith("+84")) {
            normalizedPhone = `0${normalizedPhone.slice(3)}`;
        } else if (normalizedPhone.startsWith("84")) {
            normalizedPhone = `0${normalizedPhone.slice(2)}`;
        }
        if (!/^0\d{9}$/.test(normalizedPhone)) {
            setSubmitError(
                "Số điện thoại phải là số Việt Nam 10 chữ số, ví dụ 0901234567.",
            );
            return;
        }
        if (!customerName.trim()) {
            setSubmitError("Vui lòng nhập tên người nhận.");
            return;
        }
        if (address.trim().length < 5) {
            setSubmitError("Vui lòng nhập địa chỉ giao hàng cụ thể.");
            return;
        }

        setSubmitting(true);
        try {
            const order = await createStorefrontOrder({
                user_id: selectedCustomer.id,
                customer_name: customerName.trim(),
                customer_phone: normalizedPhone,
                shipping_address: address.trim(),
                payment_method: paymentMethod,
                note: note.trim() || undefined,
                items: cartLines.map((line) => ({
                    product_id: line.product.id,
                    quantity: line.quantity,
                })),
            });
            setCreatedOrder(order);
            window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (error) {
            setSubmitError(
                error instanceof Error
                    ? error.message
                    : "Không thể tạo đơn hàng. Vui lòng thử lại.",
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (createdOrder) {
        return (
            <div className="min-h-screen bg-background">
                <StoreHeader />
                <div className="border-b border-amber-200/70 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800">
                    Trang mua hàng demo · Đơn được lưu trực tiếp vào cơ sở dữ liệu
                </div>
                <OrderSuccess order={createdOrder} onNewOrder={resetAfterOrder} />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background">
            <StoreHeader />
            <div className="border-b border-amber-200/70 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800">
                Trang mua hàng demo · Đơn được lưu trực tiếp vào cơ sở dữ liệu,
                không dùng cho giao dịch thật.
            </div>

            <main>
                <section className="relative overflow-hidden border-b border-border bg-linear-to-br from-primary/8 via-background to-violet-500/8">
                    <div className="pointer-events-none absolute -right-24 -top-32 size-80 rounded-full bg-primary/10 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-32 left-10 size-72 rounded-full bg-violet-500/10 blur-3xl" />
                    <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
                        <Badge
                            variant="secondary"
                            className="gap-1.5 rounded-full border border-primary/15 bg-primary/5 px-3 py-1 text-primary"
                        >
                            <Sparkles className="size-3" />
                            Cửa hàng mô phỏng cho đồ án
                        </Badge>
                        <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
                            Chọn món đồ. Đặt hàng.{" "}
                            <span className="text-primary">Hỏi chatbot.</span>
                        </h1>
                        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
                            Chọn một tài khoản khách hàng, thêm sản phẩm vào giỏ và
                            đặt hàng. Đơn hàng được lưu vào PostgreSQL để bạn test
                            ngay chức năng tra cứu đơn bằng mã đơn hoặc số điện
                            thoại.
                        </p>
                        <div className="mt-8 grid max-w-3xl gap-3 sm:grid-cols-3">
                            {[
                                ["01", "Chọn tài khoản", "Đơn sẽ thuộc về khách này"],
                                ["02", "Chọn sản phẩm", "Danh mục cố định, không ảnh hưởng DB"],
                                ["03", "Nhận mã đơn", "Đăng nhập và hỏi chatbot"],
                            ].map(([step, title, description]) => (
                                <div
                                    key={step}
                                    className="rounded-2xl border border-border/80 bg-card/70 p-4 backdrop-blur-sm"
                                >
                                    <div className="text-xs font-bold text-primary">
                                        {step}
                                    </div>
                                    <div className="mt-1 text-sm font-semibold text-foreground">
                                        {title}
                                    </div>
                                    <div className="mt-1 text-xs text-muted-foreground">
                                        {description}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
                    {loadError && (
                        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                            <span>{loadError}</span>
                            <button
                                type="button"
                                onClick={() => setReloadKey((value) => value + 1)}
                                className={buttonVariants({
                                    variant: "outline",
                                    size: "sm",
                                })}
                            >
                                Tải lại
                            </button>
                        </div>
                    )}

                    <section id="customer" className="scroll-mt-24 pt-10">
                        <StepHeading
                            step="01"
                            title="Chọn tài khoản khách hàng"
                            description="Đây là tài khoản sẽ sở hữu đơn hàng. Khách đăng nhập tài khoản này để chatbot tra cứu."
                        />

                        <div className="mt-5 rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
                            {loading ? (
                                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                                    {Array.from({ length: 6 }).map((_, index) => (
                                        <div
                                            key={index}
                                            className="h-[74px] animate-pulse rounded-2xl bg-muted"
                                        />
                                    ))}
                                </div>
                            ) : (
                                <>
                                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="relative w-full sm:max-w-sm">
                                            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                                            <Input
                                                value={customerSearch}
                                                onChange={(event) =>
                                                    setCustomerSearch(
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="Tìm theo username hoặc email..."
                                                className="h-10 pl-9"
                                            />
                                        </div>
                                        <Badge
                                            variant="secondary"
                                            className="w-fit gap-1.5 rounded-full"
                                        >
                                            <Users className="size-3" />
                                            {filteredCustomers.length} tài khoản
                                        </Badge>
                                    </div>

                                    {filteredCustomers.length === 0 ? (
                                        <div className="mt-4 rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                                            Không tìm thấy tài khoản phù hợp.
                                        </div>
                                    ) : (
                                        <div className="mt-4 grid max-h-80 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                                            {filteredCustomers.map((customer) => {
                                                const selected =
                                                    customer.id ===
                                                    selectedCustomerId;
                                                return (
                                                    <button
                                                        key={customer.id}
                                                        type="button"
                                                        aria-pressed={selected}
                                                        onClick={() =>
                                                            selectCustomer(customer)
                                                        }
                                                        className={cn(
                                                            "flex items-center gap-3 rounded-2xl border p-3 text-left transition-all",
                                                            selected
                                                                ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                                                                : "border-border bg-background hover:border-primary/40 hover:bg-muted/40",
                                                        )}
                                                    >
                                                        <span
                                                            className={cn(
                                                                "flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold",
                                                                selected
                                                                    ? "bg-primary text-primary-foreground"
                                                                    : "bg-muted text-muted-foreground",
                                                            )}
                                                        >
                                                            {initials(
                                                                customer.username,
                                                            )}
                                                        </span>
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate text-sm font-semibold text-foreground">
                                                                {customer.username}
                                                            </span>
                                                            <span className="block truncate text-xs text-muted-foreground">
                                                                {customer.email}
                                                            </span>
                                                        </span>
                                                        <span className="flex shrink-0 flex-col items-end gap-1">
                                                            <Badge
                                                                variant="outline"
                                                                className="h-4 px-1.5 text-[10px]"
                                                            >
                                                                {ROLE_LABELS[
                                                                    customer.role
                                                                ] ?? customer.role}
                                                            </Badge>
                                                            {selected && (
                                                                <Check className="size-4 text-primary" />
                                                            )}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </section>

                    <section id="catalog" className="scroll-mt-24 pt-12">
                        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                            <StepHeading
                                step="02"
                                title="Chọn sản phẩm"
                                description="Danh mục sản phẩm cố định dùng cho demo, không thay đổi dữ liệu knowledge base."
                            />
                            <div className="flex flex-wrap gap-2">
                                {categories.map((item) => (
                                    <button
                                        key={item}
                                        type="button"
                                        onClick={() => setCategory(item)}
                                        className={cn(
                                            "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                                            category === item
                                                ? "border-primary bg-primary text-primary-foreground"
                                                : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                                        )}
                                    >
                                        {item}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                {loading
                                    ? Array.from({ length: 6 }).map((_, index) => (
                                          <div
                                              key={index}
                                              className="h-72 animate-pulse rounded-2xl bg-muted"
                                          />
                                      ))
                                    : visibleProducts.map((product, index) => {
                                          const quantity = cart[product.id] ?? 0;
                                          return (
                                              <article
                                                  key={product.id}
                                                  className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                                              >
                                                  <div
                                                      className={cn(
                                                          "relative flex h-36 items-center justify-center bg-linear-to-br",
                                                          PRODUCT_ACCENTS[
                                                              index %
                                                                  PRODUCT_ACCENTS.length
                                                          ],
                                                      )}
                                                  >
                                                      <span className="text-6xl transition-transform duration-300 group-hover:scale-110">
                                                          {product.emoji}
                                                      </span>
                                                      {product.badge && (
                                                          <Badge className="absolute left-3 top-3 rounded-full bg-foreground/85 text-background">
                                                              {product.badge}
                                                          </Badge>
                                                      )}
                                                  </div>
                                                  <div className="flex flex-1 flex-col p-4">
                                                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                                                          {product.category}
                                                      </span>
                                                      <h3 className="mt-1.5 text-sm font-semibold text-foreground">
                                                          {product.name}
                                                      </h3>
                                                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                                                          {product.description}
                                                      </p>
                                                      <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                                                          <span className="font-display text-base font-bold text-foreground">
                                                              {formatCurrency(
                                                                  product.price,
                                                              )}
                                                          </span>
                                                          {quantity > 0 ? (
                                                              <div className="flex items-center gap-1 rounded-full border border-border bg-background p-0.5">
                                                                  <button
                                                                      type="button"
                                                                      onClick={() =>
                                                                          decreaseFromCart(
                                                                              product.id,
                                                                          )
                                                                      }
                                                                      aria-label={`Giảm ${product.name}`}
                                                                      className="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                                                  >
                                                                      <Minus className="size-3.5" />
                                                                  </button>
                                                                  <span className="w-6 text-center text-sm font-semibold text-foreground">
                                                                      {quantity}
                                                                  </span>
                                                                  <button
                                                                      type="button"
                                                                      onClick={() =>
                                                                          addToCart(
                                                                              product.id,
                                                                          )
                                                                      }
                                                                      aria-label={`Thêm ${product.name}`}
                                                                      className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
                                                                  >
                                                                      <Plus className="size-3.5" />
                                                                  </button>
                                                              </div>
                                                          ) : (
                                                              <button
                                                                  type="button"
                                                                  onClick={() =>
                                                                      addToCart(
                                                                          product.id,
                                                                      )
                                                                  }
                                                                  className={cn(
                                                                      buttonVariants({
                                                                          size: "sm",
                                                                      }),
                                                                      "gap-1.5",
                                                                  )}
                                                              >
                                                                  <Plus className="size-3.5" />
                                                                  Thêm
                                                              </button>
                                                          )}
                                                      </div>
                                                  </div>
                                              </article>
                                          );
                                      })}
                            </div>

                            <aside className="lg:sticky lg:top-24">
                                <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2">
                                            <ShoppingCart className="size-4 text-primary" />
                                            <h3 className="text-sm font-semibold text-foreground">
                                                Giỏ hàng
                                            </h3>
                                        </div>
                                        <Badge
                                            variant="secondary"
                                            className="rounded-full"
                                        >
                                            {cartCount} món
                                        </Badge>
                                    </div>

                                    {cartLines.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
                                            <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                                                <ShoppingBag className="size-6" />
                                            </span>
                                            <p className="mt-3 text-sm font-medium text-foreground">
                                                Giỏ hàng đang trống
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Chọn vài món đồ ở bên trái để bắt đầu.
                                            </p>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="mt-4 space-y-3">
                                                {cartLines.map((line) => (
                                                    <div
                                                        key={line.product.id}
                                                        className="flex items-start gap-3"
                                                    >
                                                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-xl">
                                                            {line.product.emoji}
                                                        </span>
                                                        <div className="min-w-0 flex-1">
                                                            <div className="truncate text-sm font-medium text-foreground">
                                                                {line.product.name}
                                                            </div>
                                                            <div className="text-xs text-muted-foreground">
                                                                {formatCurrency(
                                                                    line.product
                                                                        .price,
                                                                )}{" "}
                                                                × {line.quantity}
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-col items-end gap-1">
                                                            <span className="text-sm font-semibold text-foreground">
                                                                {formatCurrency(
                                                                    line.product
                                                                        .price *
                                                                        line.quantity,
                                                                )}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    removeFromCart(
                                                                        line.product
                                                                            .id,
                                                                    )
                                                                }
                                                                aria-label={`Xóa ${line.product.name}`}
                                                                className="text-muted-foreground transition-colors hover:text-destructive"
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="mt-4 rounded-xl bg-muted/50 p-3">
                                                {remainingForFreeShipping > 0 ? (
                                                    <>
                                                        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                                                            <span>
                                                                Mua thêm{" "}
                                                                {formatCurrency(
                                                                    remainingForFreeShipping,
                                                                )}{" "}
                                                                để freeship
                                                            </span>
                                                            <Truck className="size-4" />
                                                        </div>
                                                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                                                            <div
                                                                className="h-full rounded-full bg-primary transition-all"
                                                                style={{
                                                                    width: `${Math.min(
                                                                        100,
                                                                        (subtotal /
                                                                            FREE_SHIPPING_THRESHOLD) *
                                                                            100,
                                                                    )}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </>
                                                ) : (
                                                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-600">
                                                        <CheckCircle2 className="size-4" />
                                                        Đơn hàng được miễn phí vận chuyển
                                                    </div>
                                                )}
                                            </div>

                                            <div className="mt-4">
                                                <Totals
                                                    subtotal={subtotal}
                                                    shippingFee={shippingFee}
                                                    total={total}
                                                />
                                            </div>

                                            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-dashed border-border px-3 py-2 text-xs">
                                                <span className="flex items-center gap-1.5 text-muted-foreground">
                                                    <UserRound className="size-3.5" />
                                                    {selectedCustomer
                                                        ? selectedCustomer.username
                                                        : "Chưa chọn tài khoản"}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        scrollToId("customer")
                                                    }
                                                    className="font-medium text-primary hover:underline"
                                                >
                                                    Đổi
                                                </button>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    scrollToId(
                                                        selectedCustomer
                                                            ? "checkout"
                                                            : "customer",
                                                    )
                                                }
                                                className={cn(
                                                    buttonVariants({
                                                        size: "lg",
                                                    }),
                                                    "mt-4 h-10 w-full",
                                                )}
                                            >
                                                {selectedCustomer
                                                    ? "Tiến hành thanh toán"
                                                    : "Chọn tài khoản trước"}
                                                <ChevronRight className="size-4" />
                                            </button>
                                        </>
                                    )}
                                </div>
                            </aside>
                        </div>
                    </section>

                    <section id="checkout" className="scroll-mt-24 pt-12">
                        <StepHeading
                            step="03"
                            title="Xác nhận đơn hàng"
                            description="Kiểm tra tài khoản nhận đơn, điền thông tin giao hàng và đặt hàng."
                        />

                        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
                            <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="text-base font-semibold text-foreground">
                                            Thông tin nhận hàng
                                        </h3>
                                        <p className="mt-0.5 text-xs text-muted-foreground">
                                            Thông tin này sẽ xuất hiện trong đơn và
                                            chatbot có thể tra cứu.
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={fillSampleInfo}
                                        className={buttonVariants({
                                            variant: "outline",
                                            size: "sm",
                                        })}
                                    >
                                        Điền thông tin mẫu
                                    </button>
                                </div>

                                {selectedCustomer ? (
                                    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-primary/15 bg-primary/5 p-3">
                                        <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                                            <UserRound className="size-4" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                                                Tài khoản nhận đơn
                                            </div>
                                            <div className="truncate text-sm font-medium text-foreground">
                                                {selectedCustomer.username}{" "}
                                                <span className="font-normal text-muted-foreground">
                                                    · {selectedCustomer.email}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => scrollToId("customer")}
                                            className="shrink-0 text-xs font-medium text-primary hover:underline"
                                        >
                                            Đổi
                                        </button>
                                    </div>
                                ) : (
                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                                        <span>
                                            Bạn chưa chọn tài khoản khách hàng.
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => scrollToId("customer")}
                                            className="font-semibold underline underline-offset-4"
                                        >
                                            Chọn ngay
                                        </button>
                                    </div>
                                )}

                                <form
                                    onSubmit={handleCheckout}
                                    className="mt-5 flex flex-col gap-4"
                                >
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <Field
                                            label="Tên người nhận"
                                            htmlFor="store-customer-name"
                                        >
                                            <Input
                                                id="store-customer-name"
                                                value={customerName}
                                                onChange={(event) =>
                                                    setCustomerName(
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="Nguyễn Văn An"
                                                className="h-10"
                                                required
                                            />
                                        </Field>
                                        <Field
                                            label="Số điện thoại"
                                            htmlFor="store-customer-phone"
                                            hint="10 số, dùng để tra cứu"
                                        >
                                            <Input
                                                id="store-customer-phone"
                                                value={phone}
                                                onChange={(event) =>
                                                    setPhone(event.target.value)
                                                }
                                                placeholder="0901234567"
                                                inputMode="tel"
                                                className="h-10"
                                                required
                                            />
                                        </Field>
                                    </div>

                                    <Field
                                        label="Địa chỉ giao hàng"
                                        htmlFor="store-address"
                                    >
                                        <Textarea
                                            id="store-address"
                                            value={address}
                                            onChange={(event) =>
                                                setAddress(event.target.value)
                                            }
                                            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                                            className="min-h-20"
                                            required
                                        />
                                    </Field>

                                    <div className="flex flex-col gap-1.5">
                                        <span className="text-sm font-medium text-foreground">
                                            Phương thức thanh toán
                                        </span>
                                        <div className="grid gap-2 sm:grid-cols-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPaymentMethod("COD")
                                                }
                                                className={cn(
                                                    "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                                                    paymentMethod === "COD"
                                                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                                                        : "border-border bg-background hover:bg-muted/40",
                                                )}
                                            >
                                                <Wallet className="mt-0.5 size-4 shrink-0 text-primary" />
                                                <span className="flex-1">
                                                    <span className="block text-sm font-medium text-foreground">
                                                        Thanh toán khi nhận hàng
                                                    </span>
                                                    <span className="block text-xs text-muted-foreground">
                                                        COD · thanh toán cho shipper
                                                    </span>
                                                </span>
                                                {paymentMethod === "COD" && (
                                                    <CheckCircle2 className="size-4 shrink-0 text-primary" />
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPaymentMethod(
                                                        "BANK_TRANSFER",
                                                    )
                                                }
                                                className={cn(
                                                    "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                                                    paymentMethod ===
                                                        "BANK_TRANSFER"
                                                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                                                        : "border-border bg-background hover:bg-muted/40",
                                                )}
                                            >
                                                <CreditCard className="mt-0.5 size-4 shrink-0 text-primary" />
                                                <span className="flex-1">
                                                    <span className="block text-sm font-medium text-foreground">
                                                        Chuyển khoản ngân hàng
                                                    </span>
                                                    <span className="block text-xs text-muted-foreground">
                                                        Đơn ở trạng thái chưa thanh toán
                                                    </span>
                                                </span>
                                                {paymentMethod ===
                                                    "BANK_TRANSFER" && (
                                                    <CheckCircle2 className="size-4 shrink-0 text-primary" />
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    <Field
                                        label="Ghi chú"
                                        htmlFor="store-note"
                                        hint="Không bắt buộc"
                                    >
                                        <Textarea
                                            id="store-note"
                                            value={note}
                                            onChange={(event) =>
                                                setNote(event.target.value)
                                            }
                                            placeholder="Ví dụ: Giao trong giờ hành chính"
                                            className="min-h-16"
                                        />
                                    </Field>

                                    {submitError && (
                                        <div
                                            role="alert"
                                            className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
                                        >
                                            {submitError}
                                        </div>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={
                                            submitting ||
                                            !selectedCustomer ||
                                            cartLines.length === 0
                                        }
                                        className={cn(
                                            buttonVariants({ size: "lg" }),
                                            "h-11 w-full text-sm",
                                        )}
                                    >
                                        {submitting ? (
                                            <LoaderCircle className="animate-spin" />
                                        ) : (
                                            <ShoppingBag />
                                        )}
                                        {submitting
                                            ? "Đang tạo đơn..."
                                            : "Đặt hàng"}
                                    </button>
                                    <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
                                        Bằng việc đặt hàng, bạn xác nhận đây là
                                        giao dịch demo. Đơn sẽ được gắn với tài
                                        khoản{" "}
                                        {selectedCustomer?.username ? (
                                            <strong className="text-foreground">
                                                {selectedCustomer.username}
                                            </strong>
                                        ) : (
                                            "khách hàng đã chọn"
                                        )}
                                        .
                                    </p>
                                </form>
                            </div>

                            <aside className="lg:sticky lg:top-24">
                                <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2">
                                            <Package className="size-4 text-primary" />
                                            <h3 className="text-sm font-semibold text-foreground">
                                                Đơn hàng của bạn
                                            </h3>
                                        </div>
                                        <Badge
                                            variant="secondary"
                                            className="rounded-full"
                                        >
                                            {cartCount} món
                                        </Badge>
                                    </div>

                                    {cartLines.length === 0 ? (
                                        <div className="py-8 text-center text-sm text-muted-foreground">
                                            Chưa có sản phẩm nào trong giỏ.
                                        </div>
                                    ) : (
                                        <>
                                            <div className="mt-4 space-y-3">
                                                {cartLines.map((line) => (
                                                    <div
                                                        key={line.product.id}
                                                        className="flex items-center justify-between gap-3 text-sm"
                                                    >
                                                        <span className="flex min-w-0 items-center gap-2">
                                                            <span className="text-lg">
                                                                {line.product.emoji}
                                                            </span>
                                                            <span className="truncate text-muted-foreground">
                                                                {line.product.name}{" "}
                                                                × {line.quantity}
                                                            </span>
                                                        </span>
                                                        <span className="shrink-0 font-medium text-foreground">
                                                            {formatCurrency(
                                                                line.product.price *
                                                                    line.quantity,
                                                            )}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                            <div className="mt-4 border-t border-border pt-4">
                                                <Totals
                                                    subtotal={subtotal}
                                                    shippingFee={shippingFee}
                                                    total={total}
                                                />
                                            </div>
                                        </>
                                    )}

                                    <div className="mt-4 space-y-2 rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                                        <div className="flex items-center gap-2">
                                            <Truck className="size-3.5 shrink-0" />
                                            Miễn phí vận chuyển cho đơn từ{" "}
                                            {formatCurrency(
                                                FREE_SHIPPING_THRESHOLD,
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Phone className="size-3.5 shrink-0" />
                                            Dùng SĐT trong đơn để hỏi chatbot
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <ShieldCheck className="size-3.5 shrink-0" />
                                            Đơn chỉ tra cứu được bởi tài khoản sở hữu
                                        </div>
                                    </div>
                                </div>
                            </aside>
                        </div>
                    </section>
                </div>
            </main>

            <footer className="border-t border-border py-8">
                <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
                    <span>© 2026 RAG Mart · Trang mua hàng demo</span>
                    <span>
                        Đơn hàng được lưu vào cùng cơ sở dữ liệu với chatbot
                    </span>
                </div>
            </footer>
        </div>
    );
}

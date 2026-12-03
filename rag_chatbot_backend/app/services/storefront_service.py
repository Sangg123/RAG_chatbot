from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Order, OrderItem, User
from app.schemas.storefront import (
    StorefrontOrderCreate,
    StorefrontOrderItemResponse,
    StorefrontOrderResponse,
)
from app.services.order_service import (
    ORDER_STATUS_LABELS,
    PAYMENT_STATUS_LABELS,
    normalize_phone,
)

FREE_SHIPPING_THRESHOLD = Decimal("500000")
DEFAULT_SHIPPING_FEE = Decimal("30000")
ESTIMATED_DELIVERY_DAYS = 3

# Danh mục sản phẩm cố định cho trang mua hàng demo. Giá tính bằng VND.
PRODUCTS: tuple[dict, ...] = (
    {
        "id": "ao-thun-cotton",
        "name": "Áo thun cotton",
        "description": "Cotton 100%, form rộng thoải mái, phù hợp mặc hằng ngày.",
        "category": "Thời trang",
        "price": 199000,
        "emoji": "👕",
        "badge": "Bán chạy",
    },
    {
        "id": "quan-jean-slim",
        "name": "Quần jean slim",
        "description": "Chất jean co giãn nhẹ, form slim tôn dáng, dễ phối đồ.",
        "category": "Thời trang",
        "price": 459000,
        "emoji": "👖",
        "badge": None,
    },
    {
        "id": "ao-khoac-gio",
        "name": "Áo khoác gió",
        "description": "Chống nắng, cản gió nhẹ, có mũ điều chỉnh và túi khóa kéo.",
        "category": "Thời trang",
        "price": 249000,
        "emoji": "🧥",
        "badge": None,
    },
    {
        "id": "giay-sneaker",
        "name": "Giày sneaker",
        "description": "Đế êm nhẹ, thiết kế trẻ trung, đi làm hay dạo phố đều hợp.",
        "category": "Thời trang",
        "price": 459000,
        "emoji": "👟",
        "badge": "Mới",
    },
    {
        "id": "tai-nghe-bluetooth",
        "name": "Tai nghe Bluetooth",
        "description": "Kết nối ổn định, pin 24 giờ, chống ồn thụ động khi di chuyển.",
        "category": "Công nghệ",
        "price": 529000,
        "emoji": "🎧",
        "badge": "Nổi bật",
    },
    {
        "id": "ban-phim-co",
        "name": "Bàn phím cơ",
        "description": "Switch êm, đèn nền trắng, layout 75% gọn cho bàn làm việc.",
        "category": "Công nghệ",
        "price": 899000,
        "emoji": "⌨️",
        "badge": None,
    },
    {
        "id": "chuot-khong-day",
        "name": "Chuột không dây",
        "description": "Cảm biến mượt, kết nối 2.4GHz, pin dùng đến 6 tháng.",
        "category": "Công nghệ",
        "price": 399000,
        "emoji": "🖱️",
        "badge": None,
    },
    {
        "id": "dong-ho-thong-minh",
        "name": "Đồng hồ thông minh",
        "description": "Theo dõi sức khỏe, hiển thị thông báo, chống nước IP67.",
        "category": "Công nghệ",
        "price": 799000,
        "emoji": "⌚",
        "badge": "Mới",
    },
    {
        "id": "balo-laptop",
        "name": "Balo laptop",
        "description": "Ngăn chống sốc 15.6 inch, nhiều ngăn phụ, quai đeo êm vai.",
        "category": "Phụ kiện",
        "price": 399000,
        "emoji": "🎒",
        "badge": None,
    },
    {
        "id": "vi-da",
        "name": "Ví da",
        "description": "Da PU mềm, nhiều khe thẻ, thiết kế tối giản dễ dùng.",
        "category": "Phụ kiện",
        "price": 279000,
        "emoji": "👛",
        "badge": None,
    },
    {
        "id": "binh-giu-nhiet",
        "name": "Bình giữ nhiệt",
        "description": "Giữ nóng 12 giờ, giữ lạnh 24 giờ, dung tích 500ml.",
        "category": "Phụ kiện",
        "price": 159000,
        "emoji": "🥤",
        "badge": "Tiết kiệm",
    },
    {
        "id": "sac-du-phong",
        "name": "Sạc dự phòng",
        "description": "Dung lượng 10.000mAh, sạc nhanh 20W, có 2 cổng USB-C/A.",
        "category": "Phụ kiện",
        "price": 349000,
        "emoji": "🔋",
        "badge": None,
    },
)

_PRODUCT_BY_ID = {product["id"]: product for product in PRODUCTS}


def list_products() -> list[dict]:
    return list(PRODUCTS)


async def _generate_order_code(db: AsyncSession) -> str:
    """Tạo mã đơn dạng DHxxxxxx, kiểm tra trùng trước khi ghi."""
    for _ in range(20):
        code = f"DH{secrets.randbelow(900000) + 100000}"
        exists = await db.scalar(select(Order.id).where(Order.order_code == code))
        if exists is None:
            return code
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Không thể tạo mã đơn hàng, vui lòng thử lại.",
    )


async def create_storefront_order(
    db: AsyncSession,
    payload: StorefrontOrderCreate,
) -> tuple[Order, User]:
    if len(payload.customer_name.strip()) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tên người nhận phải có ít nhất 2 ký tự.",
        )
    if len(payload.shipping_address.strip()) < 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Địa chỉ giao hàng phải có ít nhất 5 ký tự.",
        )

    user = await db.scalar(select(User).where(User.id == payload.user_id))
    if not user or not user.is_active or user.role != "user":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy khách hàng đang hoạt động.",
        )

    # Gộp các dòng trùng sản phẩm để tránh tạo order_items trùng lặp.
    quantities: dict[str, int] = {}
    for item in payload.items:
        quantities[item.product_id] = quantities.get(item.product_id, 0) + item.quantity

    order_items: list[OrderItem] = []
    subtotal = Decimal("0")
    for product_id, quantity in quantities.items():
        product = _PRODUCT_BY_ID.get(product_id)
        if product is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Sản phẩm không tồn tại: {product_id}",
            )
        if quantity > 99:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Số lượng tối đa cho mỗi sản phẩm là 99.",
            )

        unit_price = Decimal(product["price"])
        subtotal += unit_price * quantity
        order_items.append(
            OrderItem(
                product_name=product["name"],
                quantity=quantity,
                unit_price=unit_price,
            )
        )

    shipping_fee = (
        Decimal("0") if subtotal >= FREE_SHIPPING_THRESHOLD else DEFAULT_SHIPPING_FEE
    )
    now = datetime.now(timezone.utc)
    order = Order(
        user_id=user.id,
        order_code=await _generate_order_code(db),
        customer_name=payload.customer_name,
        customer_phone=normalize_phone(payload.customer_phone),
        shipping_address=payload.shipping_address,
        status="PENDING",
        payment_method=payload.payment_method,
        payment_status="UNPAID",
        subtotal=subtotal,
        shipping_fee=shipping_fee,
        total_amount=subtotal + shipping_fee,
        estimated_delivery=now + timedelta(days=ESTIMATED_DELIVERY_DAYS),
        note=(payload.note or "").strip() or None,
        ordered_at=now,
        created_at=now,
        updated_at=now,
        items=order_items,
    )
    db.add(order)
    await db.commit()
    return order, user


def serialize_storefront_order(order: Order, user: User) -> StorefrontOrderResponse:
    items = [
        StorefrontOrderItemResponse(
            product_name=item.product_name,
            quantity=item.quantity,
            unit_price=float(item.unit_price),
            line_total=float(item.unit_price) * item.quantity,
        )
        for item in order.items
    ]
    return StorefrontOrderResponse(
        order_code=order.order_code,
        user_id=order.user_id,
        customer_username=user.username,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        shipping_address=order.shipping_address,
        status=order.status,
        status_label=ORDER_STATUS_LABELS.get(order.status, order.status),
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        payment_status_label=PAYMENT_STATUS_LABELS.get(
            order.payment_status or "", order.payment_status
        ),
        items=items,
        item_count=sum(item.quantity for item in order.items),
        subtotal=float(order.subtotal),
        shipping_fee=float(order.shipping_fee),
        total_amount=float(order.total_amount),
        currency="VND",
        ordered_at=order.ordered_at,
        estimated_delivery=order.estimated_delivery,
        note=order.note,
    )

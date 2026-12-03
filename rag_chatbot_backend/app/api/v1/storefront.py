from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.dependencies import get_db
from app.models import User
from app.schemas.storefront import (
    StorefrontCustomer,
    StorefrontOrderCreate,
    StorefrontOrderResponse,
    StorefrontProduct,
)
from app.services.storefront_service import (
    create_storefront_order,
    list_products,
    serialize_storefront_order,
)

router = APIRouter(prefix="/storefront", tags=["storefront"])


# Các endpoint dưới đây cố tình không yêu cầu đăng nhập vì đây là trang
# mua hàng demo dùng để tạo đơn thử cho chức năng tool calling. Không dùng
# cách này cho môi trường production thật.
@router.get("/products", response_model=list[StorefrontProduct])
async def get_storefront_products():
    return list_products()


@router.get("/customers", response_model=list[StorefrontCustomer])
async def get_storefront_customers(
    search: str | None = Query(default=None, max_length=100),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(User)
        .where(User.is_active.is_(True), User.role == "user")
        .order_by(User.username.asc())
        .limit(200)
    )
    if search:
        safe = search.replace("%", r"\%").replace("_", r"\_")
        stmt = stmt.where(
            or_(
                User.username.ilike(f"%{safe}%"),
                User.email.ilike(f"%{safe}%"),
            )
        )
    users = (await db.scalars(stmt)).all()
    return list(users)


@router.post(
    "/orders",
    response_model=StorefrontOrderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_order(
    payload: StorefrontOrderCreate,
    db: AsyncSession = Depends(get_db),
):
    order, user = await create_storefront_order(db, payload)
    return serialize_storefront_order(order, user)

"use client";

import type { DeliveryMethod } from "@/api/deliveries";
import type { OrderDetail } from "@/api/orders";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { DELIVERY_METHODS } from "@/lib/constants";

export interface PrepDeliveryFormProps {
  deliveryMethod: DeliveryMethod;
  shipperId: string;
  shippers: NonNullable<OrderDetail["available_shippers"]>;
  loading: boolean;
  fefoInsufficient: boolean;
  assignedPickerUserId: number | string | null;
  isSelfPicker: boolean;
  isAdmin: boolean;
  onDeliveryMethodChange: (method: DeliveryMethod) => void;
  onShipperChange: (shipperId: string) => void;
  onAllocate: () => void;
}

/** Cụm chọn phương thức giao, phân công Shipper và nút xác nhận xuất FEFO (`UC-14`). */
export function PrepDeliveryForm({
  deliveryMethod,
  shipperId,
  shippers,
  loading,
  fefoInsufficient,
  assignedPickerUserId,
  isSelfPicker,
  isAdmin,
  onDeliveryMethodChange,
  onShipperChange,
  onAllocate,
}: PrepDeliveryFormProps) {
  const blockedByOtherPicker =
    assignedPickerUserId != null && !isSelfPicker && !isAdmin;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Select
          id="prep-delivery-method"
          label="Phương thức giao"
          value={deliveryMethod}
          disabled={loading}
          onChange={(event) =>
            onDeliveryMethodChange(event.target.value as DeliveryMethod)
          }
        >
          <option value={DELIVERY_METHODS.INTERNAL_BIKE}>
            Nhân viên đi xe máy giao
          </option>
          <option value={DELIVERY_METHODS.SELF_PICKUP}>Khách tự ghé lấy</option>
        </Select>

        {deliveryMethod === DELIVERY_METHODS.INTERNAL_BIKE && (
          <div className="flex flex-col" style={{ gap: "var(--space-sm)" }}>
            <Select
              id="prep-shipper"
              label="Phân công Shipper"
              value={shipperId}
              disabled={loading}
              onChange={(event) => onShipperChange(event.target.value)}
            >
              <option value="">Chọn Shipper (nếu có)</option>
              {shippers.map((shipper) => (
                <option key={String(shipper.id)} value={String(shipper.id)}>
                  {shipper.full_name}
                </option>
              ))}
            </Select>
            {shippers.length === 0 && (
              <Alert
                variant="info"
                code="BIZ-009"
                message="Chi nhánh chưa có nhân sự Giao hàng. Vẫn có thể xuất kho và gán nhân sự sau tại UC-33."
              />
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="primary"
          loading={loading}
          loadingText="Đang xuất FEFO..."
          disabled={Boolean(fefoInsufficient || blockedByOtherPicker)}
          onClick={onAllocate}
        >
          Xác nhận xuất FEFO &amp; Sẵn sàng giao
        </Button>
        {blockedByOtherPicker && (
          <p
            style={{
              color: "var(--color-text-muted)",
              fontSize: "var(--text-caption)",
            }}
          >
            Chỉ người đã nhận soạn hoặc Admin mới xác nhận được.
          </p>
        )}
      </div>
    </>
  );
}

export default PrepDeliveryForm;

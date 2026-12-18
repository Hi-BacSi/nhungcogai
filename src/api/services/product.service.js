/**
 * services/product.service.js — Danh mục sản phẩm & combo cho ô chọn ở SCR-06 (UC-09).
 *
 * Không có mã lỗi riêng: chỉ đọc và trả dữ liệu đã lược bỏ giá vốn.
 */

/**
 * @param {{ productRepository: object }} deps
 */
export function createProductService({ productRepository }) {
  return {
    /** Danh sách sản phẩm đang bán kèm combo đang mở (không có giá vốn). */
    async listProductOptions() {
      const data = await productRepository.listProductOptions();
      return { data };
    },
  };
}

export default createProductService;

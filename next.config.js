/** @type {import('next').NextConfig} */
const nextConfig = {
  // Chạy Kokoro trên trình duyệt: chặn hai gói chỉ dành cho server/Node
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      sharp: false,
      'onnxruntime-node': false,
    }
    return config
  },

  // Để Vercel đóng gói thư mục chats/ (lib/contexts.ts đọc nó bằng fs).
  // Next 15 trở lên: đặt ở cấp ngoài như dưới đây.
  // Next 14: chuyển vào trong `experimental: { ... }`.
  outputFileTracingIncludes: {
    '/api/**/*': ['./chats/**/*'],
  },
}

module.exports = nextConfig
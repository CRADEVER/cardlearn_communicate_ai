/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // /api/chat đọc thư mục chats/ lúc chạy: ép Vercel đóng gói nó cùng function
    outputFileTracingIncludes: {
      '/api/chat': ['./chats/**/*'],
    },
  },
}

module.exports = nextConfig
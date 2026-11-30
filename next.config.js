/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  // three.js phát hành ESM: để Next biên dịch cho đúng
  transpilePackages: ['three'],
  experimental: {
    // Hai route đọc thư mục chats/ lúc chạy: ép Vercel đóng gói nó cùng function
    outputFileTracingIncludes: {
      '/api/chat': ['./chats/**/*'],
      '/api/contexts': ['./chats/**/*'],
    },
  },
}

module.exports = nextConfig

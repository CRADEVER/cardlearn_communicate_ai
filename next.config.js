const { PHASE_DEVELOPMENT_SERVER } = require('next/constants')

/** @type {(phase: string) => import('next').NextConfig} */
module.exports = (phase) => {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER
  return {
    ...(isDev ? { distDir: '.next-dev' } : { output: 'standalone' }),
    // three.js phát hành ESM: để Next biên dịch cho đúng
    transpilePackages: ['three'],
    experimental: {
      serverComponentsExternalPackages: [
        '@huggingface/transformers',
        'onnxruntime-node',
      ],
      // Hai route đọc thư mục chats/ lúc chạy: ép Vercel đóng gói nó cùng function
      outputFileTracingIncludes: {
        '/api/chat': ['./chats/**/*'],
        '/api/contexts': ['./chats/**/*'],
      },
    },
  }
}

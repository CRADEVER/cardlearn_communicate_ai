/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Để Vercel đóng gói thư mục chats/ (lib/contexts.ts đọc nó bằng fs)
    outputFileTracingIncludes: {
      '/api/**/*': ['./chats/**/*'],
    },
  },

  webpack: (config) => {
    // Chạy Kokoro trên trình duyệt: chặn hai gói chỉ dành cho server/Node
    config.resolve.alias = {
      ...config.resolve.alias,
      sharp: false,
      'onnxruntime-node': false,
    }

    // Không nén các file ort*.mjs của onnxruntime-web (chứa import.meta nên bộ nén báo lỗi)
    for (const plugin of config.optimization?.minimizer ?? []) {
      if (plugin?.constructor?.name === 'TerserPlugin' && plugin.options) {
        plugin.options.exclude = /ort[^/]*\.mjs$/
      }
    }

    return config
  },
}

module.exports = nextConfig
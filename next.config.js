/** @type {import('next').NextConfig} */

// Next 14 nén mọi file .mjs xuất ra như script thường, nhưng các file ort*.mjs của
// onnxruntime-web là ES module (có import.meta) nên bộ nén báo lỗi.
// Plugin này đánh dấu chúng là "module, đã nén sẵn" để bộ nén bỏ qua.
class SkipMinifyEsmAssets {
  constructor(webpack) {
    this.webpack = webpack
  }
  apply(compiler) {
    const stage = this.webpack.Compilation.PROCESS_ASSETS_STAGE_OPTIMIZE // chạy trước bước nén
    compiler.hooks.compilation.tap('SkipMinifyEsmAssets', (compilation) => {
      compilation.hooks.processAssets.tap({ name: 'SkipMinifyEsmAssets', stage }, (assets) => {
        for (const name of Object.keys(assets)) {
          if (name.endsWith('.mjs')) {
            compilation.updateAsset(name, (source) => source, {
              minimized: true,
              javascriptModule: true,
            })
          }
        }
      })
    })
  }
}

const nextConfig = {
  experimental: {
    // Server không dùng hai gói native này (Kokoro chạy trên trình duyệt), loại khỏi bước dò file cho nhẹ.
    outputFileTracingExcludes: {
      '*': ['node_modules/onnxruntime-node/**/*', 'node_modules/sharp/**/*', 'node_modules/@img/**/*'],
    },
  },

  webpack: (config, { webpack }) => {
    // Chạy Kokoro trên trình duyệt: chặn hai gói chỉ dành cho server/Node
    config.resolve.alias = {
      ...config.resolve.alias,
      sharp: false,
      'onnxruntime-node': false,
    }

    config.plugins.push(new SkipMinifyEsmAssets(webpack))

    // NẾU build VẪN lỗi import.meta, bỏ comment dòng dưới (tắt nén toàn bộ, chắc chắn qua nhưng file JS to hơn):
    // config.optimization.minimize = false

    return config
  },
}

module.exports = nextConfig
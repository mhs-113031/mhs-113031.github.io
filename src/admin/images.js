// Images chosen in the admin panel, made smaller in the browser before upload.

// Shrink an image keeping its shape: longest side `max` px, JPEG. -> { url, w, h }
export function shrinkImage(file, max, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const src = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement('canvas')
      c.width = Math.round(img.naturalWidth * k)
      c.height = Math.round(img.naturalHeight * k)
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(src)
      resolve({ url: c.toDataURL('image/jpeg', quality), w: c.width, h: c.height })
    }
    img.onerror = () => { URL.revokeObjectURL(src); reject(new Error(`${file.name}: not an image the browser can open (use JPG or PNG).`)) }
    img.src = src
  })
}

export const dataUrlBase64 = (dataUrl) => dataUrl.slice(dataUrl.indexOf(',') + 1)

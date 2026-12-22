import { styled } from 'styled-system/jsx'

export function UserAvatar({ name, src, size = 40 }: { name: string; src: string | null; size?: number }) {
  const initial = (name.trim()[0] ?? '?').toUpperCase()
  return (
    <styled.span display="inline-flex" alignItems="center" justifyContent="center" flexShrink="0" overflow="hidden" borderRadius="pill"
      bg="gray.4" color="gray.12" fontFamily="body" fontWeight="500" style={{ width: size, height: size, boxShadow: '0 0 0 1px var(--colors-hairline-strong)', fontSize: size * 0.4 }}>
      {src ? <img src={src} alt="" width={size} height={size} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initial}
    </styled.span>
  )
}

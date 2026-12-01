import { describe, expect, it } from 'vitest'
import { readInvitation } from './invite'

describe('招待URL', () => {
  it('共有されたIDを大文字に統一する', () => {
    expect(readInvitation('#/room/ab2c9d')).toBe('AB2C9D')
  })
  it.each(['', '#guide', '#/room/', '#/room/AB01CD', '#/room/ABCDEF/more', '#/room/ABCDEF?seat=0'])(
    '無効なフラグメントを受け付けない (%s)', hash => expect(readInvitation(hash)).toBeNull(),
  )
})

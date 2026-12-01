import { test,expect } from '@playwright/test'
// Explicit opt-in: creates four anonymous users in a disposable Supabase stack.
test('4席の着席・Realtime・打牌・再接続',async({browser},info)=>{
  test.skip(process.env.MAHJONG_LIVE_TEST!=='1'||info.project.name!=='desktop','専用検証環境のみ')
  test.setTimeout(90000)
  const contexts=await Promise.all(Array.from({length:4},()=>browser.newContext()))
  try{
    const pages=await Promise.all(contexts.map(c=>c.newPage()))
    const host=pages[0]
    await host.goto('/mahjong/')
    await host.getByLabel('表示名').fill('親卓')
    await host.getByRole('button',{name:'卓を作る'}).click()
    const invite=await host.getByLabel('招待URL').inputValue()
    await Promise.all(pages.slice(1).map(async(p,i)=>{
      await p.goto(invite)
      await p.getByLabel('表示名').fill('友人'+(i+1))
      await p.getByRole('button',{name:'参加する'}).click()
      await expect(p.getByText('待機卓',{exact:false})).toBeVisible()
    }))
    for (const p of pages) {
      await expect(p.getByText('接続中',{exact:true})).toBeVisible()
      await p.getByRole('button',{name:'準備完了',exact:true}).click()
      await expect(p.getByRole('button',{name:'準備を取り消す'})).toBeVisible()
    }
    await host.getByRole('button',{name:'対局開始'}).click()
    for(const p of pages)await expect(p.getByRole('region',{name:'麻雀卓'})).toBeVisible()
    const turns=await Promise.all(pages.map(p=>p.locator('.hand button:enabled').count()))
    const active=pages[turns.findIndex(n=>n>0)]
    await active.locator('.hand button:enabled').first().click()
    await active.getByRole('button',{name:/を打つ$/}).click()
    for(const p of pages)await expect(p.locator('.river svg').first()).toBeVisible()
    await contexts[1].setOffline(true)
    await contexts[1].setOffline(false)
    await pages[1].reload()
    await expect(pages[1].getByRole('region',{name:'麻雀卓'})).toBeVisible()
    await expect(pages[1].locator('.river svg').first()).toBeVisible()
  }finally{await Promise.all(contexts.map(c=>c.close()))}
})

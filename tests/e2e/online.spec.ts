import { test,expect } from '@playwright/test'
// Explicit opt-in: creates four anonymous users in a disposable Supabase stack.
test('4席の着席・Realtime・打牌・再接続',async({browser},info)=>{
  test.skip(process.env.MAHJONG_LIVE_TEST!=='1'||info.project.name!=='desktop','専用検証環境のみ')
  test.setTimeout(process.env.MAHJONG_FULL_MATCH === '1' ? 900000 : 90000)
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
    const observer=pages.find(p=>p!==active)!
    let droppedReads=0
    await observer.route('**/functions/v1/game',async route=>{
      if(route.request().method()==='POST' && route.request().postDataJSON()?.type==='view' && droppedReads<2){
        droppedReads++
        await route.fulfill({status:503,contentType:'application/json',body:'{"error":"一時的な接続障害"}'})
      }else await route.continue()
    })
    await active.locator('.hand button:enabled').first().click()
    await active.getByRole('button',{name:/を打つ$/}).click()
    for(const p of pages)await expect(p.locator('.river svg').first()).toBeVisible({timeout:12000})
    expect(droppedReads).toBe(2)
    await observer.unroute('**/functions/v1/game')
    await contexts[1].setOffline(true)
    await contexts[1].setOffline(false)
    await pages[1].reload()
    await expect(pages[1].getByRole('region',{name:'麻雀卓'})).toBeVisible()
    await expect(pages[1].locator('.river svg').first()).toBeVisible()
    if (process.env.MAHJONG_FULL_MATCH === '1') {
      let version=Number(await pages[1].locator('.play-area').getAttribute('data-version'))
      const seen=new Set<string>()
      for(let decisions=0;decisions<1800;decisions++) {
        await Promise.all(pages.map(p=>expect(p.locator('.play-area')).toHaveAttribute('data-version',String(version),{timeout:12000})))
        if(await host.getByRole('heading',{name:'最終順位'}).count()) {
          const ranks=await host.locator('.paper li').allTextContents()
          expect(ranks).toHaveLength(4)
          for(const p of pages)expect(await p.locator('.paper li').allTextContents()).toEqual(ranks)
          console.log('全席の順位一致',decisions,'操作',Array.from(seen))
          return
        }
        let acted=false
        for(const p of pages) {
          const turn=p.locator('.hand button:enabled').last()
          const options=p.locator('.moves button:enabled')
          const labels=await options.allTextContents()
          const pick=labels.findIndex(s=>/^(ロン|ツモ和了|確認|ポン|チー|明槓|カン|見送り)/.test(s))
          if(pick<0 && !await turn.count())continue
          if(pick>=0){await options.nth(pick).click();seen.add(labels[pick].split(' ')[0])}
          else await turn.click()
          const confirmed=p.waitForResponse(r=>r.url().endsWith('/functions/v1/game') && r.request().method()==='POST' && r.request().postDataJSON()?.type==='play' && r.ok())
          await p.getByRole('button',{name:/操作を確定|を打つ$/}).click()
          const response=await (await confirmed).json()
          expect(response.version).toBe(version+1)
          version++
          acted=true
          break
        }
        expect(acted).toBe(true)
        // Four human-speed clients share the production rate budget.
        await new Promise(resolve=>setTimeout(resolve,550))
      }
      throw new Error('対局終了前に操作数の上限に達しました')
    }
  }finally{await Promise.all(contexts.map(c=>c.close()))}
})

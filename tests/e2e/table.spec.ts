import { expect,test } from '@playwright/test'
for(const orientation of ['portrait','landscape']){
  test('練習卓の表示と操作 '+orientation,async({page},info)=>{
    if(orientation==='landscape') {
      const size=page.viewportSize()!
      await page.setViewportSize({width:Math.max(size.height,size.width),height:Math.min(size.width,size.height)})
    }
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('./')
    await page.getByRole('button',{name:'ローカル練習を開始'}).click()
    await expect(page.getByRole('region',{name:'麻雀卓'})).toBeVisible()
    // The seat can be offered an interrupt before its first draw.
    for(let i=0;i<4&&!await page.locator('.hand button:enabled').count();i++){
      await page.getByRole('button',{name:'見送り',exact:true}).click()
      await page.getByRole('button',{name:'操作を確定'}).click()
    }
    const hand=page.locator('.hand button:enabled').first()
    await hand.click()
    await page.getByRole('button',{name:/を打つ$/}).click()
    expect(await page.locator('.river svg').count()).toBeGreaterThan(0)
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
    await page.screenshot({path:info.outputPath('table.png'),fullPage:true})
    expect(errors).toEqual([])
  })
}

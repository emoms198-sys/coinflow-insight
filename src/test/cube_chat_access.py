"""Live access checks. Run with CHAT_TEST_CONVERSATION_ID and a fresh outsider auth session.

The conversation must be created by separate test accounts, not production users.
Run: python3 src/test/cube_chat_access.py
"""
import asyncio
import os
import unittest
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context


async def check_access():
    configuration = {}
    for line in Path('.env').read_text().splitlines():
        if '=' in line:
            key, value = line.split('=', 1)
            configuration[key] = value.strip().strip('"\'')
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        context = await signed_in_context(browser)
        page = await context.new_page()
        await page.goto('http://localhost:8080')
        await page.wait_for_timeout(1500)
        result = await page.evaluate('''async ({url,key,conversation}) => {
          function token(value) {
            if (!value || typeof value !== 'object') return null;
            if (value.access_token) return value.access_token;
            for (const child of Object.values(value)) { const found=token(child); if(found) return found; }
            return null;
          }
          let access;
          for(let i=0;i<localStorage.length;i++) {
            try { access=access||token(JSON.parse(localStorage.getItem(localStorage.key(i)))); } catch {}
          }
          if (!access) throw Error('Test session not restored');
          const headers={apikey:key,Authorization:'Bearer '+access,'Content-Type':'application/json'};
          const userResponse=await fetch(url+'/auth/v1/user',{headers});
          const user=await userResponse.json();
          if(!user.id) throw Error('Test user unavailable');
          const root=url+'/rest/v1/';
          const rows=await (await fetch(root+'messages?conversation_id=eq.'+conversation+'&select=id',{headers})).json();
          const role=await fetch(root+'rpc/set_conversation_member_role',{method:'POST',headers,body:JSON.stringify({_conversation_id:conversation,_target_id:user.id,_role:'admin'})});
          const send=await fetch(root+'messages',{method:'POST',headers,body:JSON.stringify({conversation_id:conversation,sender_id:user.id,content:'Access check must be rejected'})});
          return {visibleMessages:rows.length,roleRejected:!role.ok,sendRejected:!send.ok};
        }''', {'url': configuration['VITE_SUPABASE_URL'],
               'key': configuration.get('VITE_SUPABASE_PUBLISHABLE_KEY', configuration.get('VITE_SUPABASE_ANON_KEY')),
               'conversation': os.environ['CHAT_TEST_CONVERSATION_ID']})
        await browser.close()
        return result


class CubeChatAccessTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = asyncio.run(check_access())

    def test_outsider_cannot_read_private_messages(self):
        self.assertEqual(self.result['visibleMessages'], 0)

    def test_outsider_cannot_send_private_messages(self):
        self.assertTrue(self.result['sendRejected'])

    def test_outsider_cannot_assign_administrator(self):
        self.assertTrue(self.result['roleRejected'])


if __name__ == '__main__':
    unittest.main()
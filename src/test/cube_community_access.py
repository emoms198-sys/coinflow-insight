"""Live access checks for communities: three separate test accounts call the API directly.

Save a signed-in browser state per account as a.json (owner), b.json (editor) and c.json (subscriber) in
QA_STATES, set QA_OWNER_ID, QA_EDITOR_ID and QA_READER_ID, then run: python3 src/test/cube_community_access.py
Never run it with real users: it creates and deletes its own communities.
"""
import os
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

env = {}
for line in Path('.env').read_text().splitlines():
    if '=' in line:
        k, v = line.split('=', 1); env[k] = v.strip().strip('"\'')
URL = env['VITE_SUPABASE_URL']; KEY = env.get('VITE_SUPABASE_PUBLISHABLE_KEY') or env.get('VITE_SUPABASE_ANON_KEY')

JS = '''async ({url,key,method,path,body,prefer}) => {
  function token(v){ if(!v||typeof v!=='object') return null; if(v.access_token) return v.access_token; for(const c of Object.values(v)){const f=token(c); if(f) return f;} return null; }
  let access; for(let i=0;i<localStorage.length;i++){ try{ access=access||token(JSON.parse(localStorage.getItem(localStorage.key(i)))); }catch{} }
  if(!access) throw Error('no session');
  const headers={apikey:key,Authorization:'Bearer '+access,'Content-Type':'application/json'};
  if(prefer) headers.Prefer=prefer;
  const r=await fetch(url+'/rest/v1/'+path,{method,headers,body:body==null?undefined:JSON.stringify(body)});
  let data=null; const text=await r.text(); try{ data=text?JSON.parse(text):null; }catch{ data=text; }
  return {ok:r.ok,status:r.status,data};
}'''

STATES = os.environ.get('QA_STATES', '/tmp/browser/states')
results = []
def check(name, cond, detail=''):
    results.append(cond)
    print(('ok   ' if cond else 'FAIL ') + name + (f'  [{detail}]' if detail and not cond else ''))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)
        pages = {}
        for who in 'abc':
            c = await b.new_context(storage_state=f"{STATES}/{who}.json")
            pg = await c.new_page(); await pg.goto('http://localhost:8080/', wait_until='domcontentloaded'); await pg.wait_for_timeout(1500)
            pages[who] = pg
        async def call(who, method, path, body=None, prefer=None):
            return await pages[who].evaluate(JS, {'url': URL, 'key': KEY, 'method': method, 'path': path, 'body': body, 'prefer': prefer})
        async def rpc(who, name, args): return await call(who, 'POST', 'rpc/' + name, args)
        A, B, C = (os.environ[name] for name in ('QA_OWNER_ID', 'QA_EDITOR_ID', 'QA_READER_ID'))

        r = await rpc('a', 'create_group_conversation', {'_title': 'QA Канал API', '_description': 'проверка', '_type': 'community', '_member_ids': [], '_is_public': True})
        cid = r['data']; check('owner creates community', r['ok'] and bool(cid), r)
        r2 = await rpc('a', 'create_group_conversation', {'_title': 'QA Закрытый API', '_description': '', '_type': 'community', '_member_ids': [], '_is_public': False})
        priv = r2['data']
        print('IDS', cid, priv)
        for who in 'bc':
            r = await rpc(who, 'join_public_community', {'_conversation_id': cid}); check(f'{who} subscribes', r['ok'], r)

        # --- subscriber cannot publish or manage ---
        r = await call('c', 'POST', 'messages', {'conversation_id': cid, 'sender_id': C, 'content': 'нельзя', 'message_type': 'post'}); check('subscriber direct insert rejected', not r['ok'], r)
        r = await rpc('c', 'publish_community_post', {'_conversation_id': cid, '_content': 'нельзя'}); check('subscriber publish rejected', not r['ok'], r)
        r = await rpc('c', 'set_community_staff', {'_conversation_id': cid, '_target_id': C, '_role': 'admin', '_permissions': {'can_post': True}}); check('subscriber cannot appoint self', not r['ok'], r)
        r = await rpc('c', 'set_conversation_member_role', {'_conversation_id': cid, '_target_id': C, '_role': 'admin'}); check('subscriber cannot set own role', not r['ok'], r)
        r = await rpc('c', 'transfer_conversation_ownership', {'_conversation_id': cid, '_target_id': C}); check('subscriber cannot take ownership', not r['ok'], r)
        r = await call('c', 'PATCH', f'conversations?id=eq.{cid}', {'title': 'взлом'}, 'return=representation'); check('subscriber cannot rename', not r['ok'] or r['data'] == [], r)
        r = await call('c', 'PATCH', f'conversation_members?conversation_id=eq.{cid}&user_id=eq.{C}', {'role': 'owner'}, 'return=representation'); check('subscriber cannot edit member row', not r['ok'] or r['data'] == [], r)
        r = await call('c', 'POST', 'community_permissions', {'conversation_id': cid, 'user_id': C, 'can_post': True, 'granted_by': C}); check('subscriber cannot insert permissions', not r['ok'], r)
        r = await call('c', 'POST', 'community_post_drafts', {'conversation_id': cid, 'author_id': C, 'content': 'x'}); check('subscriber cannot create drafts', not r['ok'], r)
        r = await rpc('c', 'community_stats', {'_conversation_id': cid}); check('subscriber cannot read statistics', not r['ok'], r)
        r = await rpc('c', 'delete_community', {'_conversation_id': cid}); check('subscriber cannot delete community', not r['ok'], r)

        # --- owner publishes with a poll ---
        r = await rpc('a', 'publish_community_post', {'_conversation_id': cid, '_content': 'Первая публикация https://cubetracer.com', '_poll_question': 'Как вам?', '_poll_options': ['Отлично', 'Хорошо']})
        p1 = r['data']; check('owner publishes post with poll', r['ok'] and bool(p1), r)

        # --- staff permissions ---
        r = await rpc('b', 'publish_community_post', {'_conversation_id': cid, '_content': 'рано'}); check('non-staff publish rejected', not r['ok'], r)
        r = await rpc('a', 'set_community_staff', {'_conversation_id': cid, '_target_id': B, '_role': 'editor', '_permissions': {'can_post': True, 'can_edit_own': True}}); check('owner appoints editor', r['ok'], r)
        r = await rpc('b', 'publish_community_post', {'_conversation_id': cid, '_content': 'Пост редактора'}); p2 = r['data']; check('editor publishes', r['ok'] and bool(p2), r)
        r = await rpc('b', 'edit_community_post', {'_message_id': p2, '_content': 'Пост редактора (изм.)'}); check('editor edits own post', r['ok'], r)
        r = await rpc('b', 'edit_community_post', {'_message_id': p1, '_content': 'чужое'}); check('editor cannot edit others', not r['ok'], r)
        r = await rpc('b', 'delete_cube_message', {'_message_id': p1}); check('editor cannot delete', not r['ok'], r)
        r = await rpc('b', 'delete_cube_message', {'_message_id': p2}); check('editor cannot delete own without permission', not r['ok'], r)
        r = await rpc('b', 'toggle_cube_message_pin', {'_message_id': p1, '_pinned': True}); check('editor cannot pin', not r['ok'], r)
        r = await rpc('b', 'set_community_staff', {'_conversation_id': cid, '_target_id': B, '_role': 'admin', '_permissions': {'can_delete': True, 'can_pin': True}}); check('staff cannot widen own permissions', not r['ok'], r)
        r = await rpc('b', 'set_community_staff', {'_conversation_id': cid, '_target_id': C, '_role': 'editor', '_permissions': {'can_post': True}}); check('staff cannot appoint others', not r['ok'], r)
        r = await call('b', 'PATCH', f'community_permissions?conversation_id=eq.{cid}&user_id=eq.{B}', {'can_delete': True}, 'return=representation'); check('staff cannot edit permission row', not r['ok'] or r['data'] == [], r)
        r = await rpc('b', 'remove_conversation_member', {'_conversation_id': cid, '_target_id': C}); check('staff without permission cannot remove subscriber', not r['ok'], r)
        r = await call('b', 'PATCH', f'conversations?id=eq.{cid}', {'title': 'взлом'}, 'return=representation'); check('staff without permission cannot rename', not r['ok'] or r['data'] == [], r)
        r = await rpc('a', 'toggle_cube_message_pin', {'_message_id': p1, '_pinned': True}); check('owner pins', r['ok'], r)

        # --- reactions: one per reader, own only ---
        r = await call('c', 'POST', 'message_reactions', {'message_id': p1, 'user_id': C, 'emoji': '❤️'}); check('subscriber reacts', r['ok'], r)
        r = await call('c', 'POST', 'message_reactions', {'message_id': p1, 'user_id': C, 'emoji': '🔥'}); check('subscriber changes reaction', r['ok'], r)
        r = await call('c', 'GET', f'message_reactions?message_id=eq.{p1}&user_id=eq.{C}&select=emoji'); check('only one reaction per reader', r['data'] == [{'emoji': '🔥'}], r)
        r = await call('c', 'POST', 'message_reactions', {'message_id': p1, 'user_id': C, 'emoji': '🎉'}); check('unknown reaction rejected', not r['ok'], r)
        r = await call('c', 'POST', 'message_reactions', {'message_id': p1, 'user_id': A, 'emoji': '👍'}); check('cannot react as someone else', not r['ok'], r)
        await call('a', 'POST', 'message_reactions', {'message_id': p1, 'user_id': A, 'emoji': '👍'})
        await call('c', 'DELETE', f'message_reactions?message_id=eq.{p1}&user_id=eq.{A}')
        r = await call('a', 'GET', f'message_reactions?message_id=eq.{p1}&user_id=eq.{A}&select=emoji'); check('cannot remove someone else\'s reaction', r['data'] == [{'emoji': '👍'}], r)
        r = await call('c', 'DELETE', f'message_reactions?message_id=eq.{p1}&user_id=eq.{C}'); 
        r = await call('c', 'GET', f'message_reactions?message_id=eq.{p1}&user_id=eq.{C}&select=emoji'); check('reader removes own reaction', r['data'] == [], r)

        # --- views and poll ---
        for who in 'acc': await rpc(who, 'record_post_views', {'_message_ids': [p1]})
        r = await rpc('c', 'community_post_stats', {'_message_ids': [p1]}); row = (r['data'] or [{}])[0]
        check('views counted once per reader', row.get('views') == 2, r)
        opt = row['poll']['options'][0]['id']
        await rpc('c', 'vote_community_poll', {'_option_id': opt})
        r = await rpc('c', 'community_post_stats', {'_message_ids': [p1]}); row = r['data'][0]
        check('poll vote counted', row['poll']['my_option'] == opt and row['poll']['options'][0]['votes'] == 1, r)
        r = await call('c', 'GET', 'post_views?select=*'); check('raw view rows are not readable', not r['ok'] or r['data'] == [], r)

        # --- mute ---
        r = await rpc('c', 'set_conversation_muted', {'_conversation_id': cid, '_muted': True}); check('subscriber mutes', r['ok'], r)
        r = await rpc('a', 'publish_community_post', {'_conversation_id': cid, '_content': 'после отключения'}); p3 = r['data']
        r = await call('c', 'GET', f'chat_notifications?message_id=eq.{p3}&select=id'); check('muted subscriber gets no notification', r['data'] == [], r)
        r = await call('b', 'GET', f'chat_notifications?message_id=eq.{p3}&select=id'); check('other subscriber is notified', len(r['data'] or []) == 1, r)

        # --- private community ---
        r = await rpc('a', 'publish_community_post', {'_conversation_id': priv, '_content': 'секрет'}); check('owner posts in private community', r['ok'], r)
        r = await call('c', 'GET', f'messages?conversation_id=eq.{priv}&select=id'); check('outsider reads no private posts', r['data'] == [], r)
        r = await call('c', 'GET', f'conversation_members?conversation_id=eq.{priv}&select=user_id'); check('outsider sees no private members', r['data'] == [], r)
        r = await rpc('c', 'join_public_community', {'_conversation_id': priv}); check('outsider cannot self-join private community', not r['ok'], r)

        # --- private profile data ---
        r = await call('c', 'GET', f'profiles?id=eq.{A}&select=*'); check('profile table row of another user hidden', r['data'] == [], r)
        for table in ['diary_entries', 'transactions', 'habits', 'goals', 'debts']:
            r = await call('c', 'GET', f'{table}?user_id=eq.{A}&select=id'); check(f'{table} of another user hidden', r['data'] == [], r)
        r = await rpc('c', 'get_cube_public_profile', {'_user_id': A}); d = r['data'] or {}
        check('public profile returns only public fields', r['ok'] and set(d.keys()) == {'id','username','full_name','bio','avatar_url','cover_id','last_seen_at','is_contact','is_blocked','can_message','communities'}, r)
        check('common communities hidden for non-contact', d.get('communities') is None, d)

        # --- ownership transfer ---
        r = await rpc('a', 'transfer_conversation_ownership', {'_conversation_id': cid, '_target_id': B}); check('owner transfers ownership', r['ok'], r)
        r = await call('a', 'GET', f'conversation_members?conversation_id=eq.{cid}&select=user_id,role'); roles = {m['user_id']: m['role'] for m in r['data']}
        check('exactly one owner after transfer', roles.get(B) == 'owner' and roles.get(A) == 'admin' and list(roles.values()).count('owner') == 1, roles)
        r = await rpc('a', 'publish_community_post', {'_conversation_id': cid, '_content': 'бывший владелец'}); check('former owner has no rights left', not r['ok'], r)
        r = await rpc('a', 'transfer_conversation_ownership', {'_conversation_id': cid, '_target_id': A}); check('former owner cannot take it back', not r['ok'], r)
        r = await rpc('b', 'remove_conversation_member', {'_conversation_id': cid, '_target_id': B}); check('owner cannot leave own community', not r['ok'], r)
        r = await call('b', 'GET', f'community_moderation?conversation_id=eq.{cid}&select=action'); actions = [x['action'] for x in (r['data'] or [])]
        check('journal records actions', all(x in actions for x in ['post_published','staff_updated','post_edited','post_pinned','ownership_transferred']), actions)
        r = await call('b', 'POST', 'community_moderation', {'conversation_id': cid, 'actor_id': B, 'action': 'fake'}); check('journal cannot be written by clients', not r['ok'], r)
        r = await rpc('c', 'remove_conversation_member', {'_conversation_id': cid, '_target_id': C}); check('subscriber leaves', r['ok'], r)

        # --- cleanup ---
        r = await rpc('b', 'delete_community', {'_conversation_id': cid}); check('owner deletes community', r['ok'], r)
        r = await rpc('a', 'delete_community', {'_conversation_id': priv}); check('owner deletes private community', r['ok'], r)
        await b.close()
    print(f'\n{sum(results)}/{len(results)} passed')
    if not all(results): raise SystemExit(1)
asyncio.run(main())

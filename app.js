const $ = (s) => document.querySelector(s);
const form = $("#chatForm"), input = $("#messageInput"), sendBtn = $("#sendBtn");
const messagesEl = $("#messages"), welcome = $("#welcome"), agentList = $("#agentList");
const participantCards = $("#participantCards");
let history = [], busy = false, agentNames = [];

function toast(message) {
  const el = $("#toast"); el.textContent = message; el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}
function addMessage({name, content, user=false, error=false}) {
  welcome.style.display = "none";
  const article = document.createElement("article");
  article.className = `message${user ? " user" : ""}${error ? " error" : ""}`;
  const avatar = document.createElement("div"); avatar.className = "message-avatar";
  avatar.textContent = user ? "U" : (name || "AI").slice(0,1).toUpperCase();
  const body = document.createElement("div"); body.className = "message-body";
  const head = document.createElement("div"); head.className = "message-head";
  head.textContent = name || (user ? "You" : "Assistant");
  const time = document.createElement("time"); time.textContent = new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
  head.append(time);
  const text = document.createElement("div"); text.className = "message-text"; text.textContent = content;
  body.append(head,text); article.append(avatar,body); messagesEl.append(article);
  $("#conversation").scrollTop = $("#conversation").scrollHeight;
}
function renderAgents(status) {
  const configured = status.agents.filter(a => a.configured);
  $("#agentCount").textContent = `${configured.length} online`;
  $("#participantTotal").textContent = configured.length;
  agentList.replaceChildren(); participantCards.replaceChildren();
  status.agents.forEach(agent => {
    const row = document.createElement("div"); row.className = "agent-row";
    const dot = document.createElement("i"); dot.className = `dot ${agent.configured ? "live" : "demo"}`;
    const label = document.createElement("span"); label.textContent = agent.name;
    const state = document.createElement("em"); state.textContent = agent.configured ? "Connected" : "Not set up";
    row.append(dot,label,state); agentList.append(row);
    if (agent.configured) {
      const card = document.createElement("div"); card.className = "participant";
      const avatar = document.createElement("div"); avatar.className = "mini-avatar"; avatar.textContent = agent.name.slice(0,1);
      const info = document.createElement("div"); info.textContent = agent.name;
      const small = document.createElement("small"); small.textContent = "Connected provider";
      info.append(small); card.append(avatar,info); participantCards.append(card);
    }
  });
  if (!configured.length) {
    const empty = document.createElement("p"); empty.className = "message-text";
    empty.textContent = "No assistants connected yet. Add provider keys to the server environment to bring them online.";
    participantCards.append(empty);
  }
}
async function loadStatus() {
  try { const r = await fetch("/api/status"); renderAgents(await r.json()); }
  catch { toast("Couldn't load provider status."); }
}
function setBusy(value) { busy = value; sendBtn.disabled = value; sendBtn.querySelector("span").textContent = value ? "Sending…" : "Send to all"; }

form.addEventListener("submit", async e => {
  e.preventDefault(); const message = input.value.trim();
  if (!message || busy) return;
  input.value = ""; input.style.height = "auto";
  addMessage({name:"You",content:message,user:true});
  const typing = document.createElement("div"); typing.className = "typing"; typing.textContent = "AI HQ is waiting for replies…";
  messagesEl.append(typing); setBusy(true);
  try {
    const response = await fetch("/api/chat", {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({message,history})
    });
    const data = await response.json();
    typing.remove();
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
    if (!data.replies?.length) addMessage({name:"AI HQ",content:"No providers returned a reply.",error:true});
    for (const reply of data.replies) {
      if (reply.error) addMessage({name:reply.name,content:reply.error,error:true});
      else addMessage({name:reply.name,content:reply.content});
    }
    history.push({role:"user",content:message});
    data.replies.filter(r=>r.content).forEach(r=>history.push({role:"assistant",content:`${r.name}: ${r.content}`}));
    history = history.slice(-16);
  } catch (err) {
    typing.remove(); addMessage({name:"AI HQ",content:err.message,error:true});
  } finally { setBusy(false); input.focus(); }
});
input.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
});
input.addEventListener("input", () => { input.style.height="auto"; input.style.height=Math.min(input.scrollHeight,130)+"px"; });
function openAbout(){ $("#aboutDialog").showModal(); }
$("#aboutBtn").addEventListener("click",openAbout); $("#infoBtn").addEventListener("click",openAbout);
$("#closeDialog").addEventListener("click",()=>$("#aboutDialog").close());
$("#okDialog").addEventListener("click",()=>$("#aboutDialog").close());
$("#newChat").addEventListener("click",()=>{history=[];messagesEl.replaceChildren();welcome.style.display="block";toast("New conversation started.");});
loadStatus();

# Sandbox contract

`POST /api/ask` accepts `mode` (`auto`, `small`, `rules`) and `selected` for identity clarification. Replies include `routing` and optionally `inference`. `POST /api/compare {text}` is a read-only HR trial on the installed models; it returns an array of measurements (tier, model, topic, intent, tokens, milliseconds, reason). State exposes installed `models` and, for HR only, up to 50 recent assistant measurements without prompt text. The model path has no command authority. The generated [OpenAPI types](../src/generated.ts) describe the full response shapes.

POST /api/demo {role} starts/switches; GET /api/state; POST /api/logout; POST /api/reset. POST /api/command {role,action,id,version,value?,channel?} where value is a string, version is the selected person's integer version (global actions use policy integer), channel is form or assistant. Each success returns State; errors {detail:string}. POST /api/ask {text,id?,role} returns {answer:string,choices?:string[],id?:string,proposal?:string,review?:boolean,source?:string,version?:number}. Only ticket/update/reconcile are assistant commands.

State (camelCase JSON; optional private fields absent outside scope)
```
role: hr|manager|joiner|it|finance|admin|reviewer
paused:boolean, agentPaused:boolean, outage:boolean, policy:number, clock:ISO date, restrictions:string[], reviewer:string (role hr or reviewer), manifests:string[], policies:string[], message:string, people:Person[]
Person:
id,name,unit,location,manager,managerId,start,added,service,grade,site,stage,owner,blocker,email: strings (ISO dates, Pending/Active, stage=Blocked|Ready|In progress|Not started|Complete)
version:number; accepted,started,ready,login,card,notice,confirmed,welcome,day30:boolean
asset,ticket,buddy,checkin,correction,document,ctc,payroll,exception,reason,reminder,startedAt,completedAt,update: strings (empty absent; asset A17 or Unknown; ticket IT-42 stays on resolution; ctc/payroll/exception = Pending|Approved|Declined|Clarification|Locked|Skipped; document = Verified|Missing|Failed)
goals:string[] length 3
events:Array<{at:string,actor:string,action:string,detail:string,policy:number,step:number}> newest first
```
Enter HR as Mira Shah (default CTC and exception reviewer), reviewer Anika Roy, finance Dev Jain, joiner Tanmay 59729, manager Girish Das 57899, IT Arjun Rao, admin Neha Singh. HR sees all. Manager direct reports, joiner own, IT/Admin/Finance started cases; non-HR roles have scoped fields. No pay, private notes or unfiltered history outside authorised human view.

Python contract server/journey.py (domain only; plain dictionaries use same keys). `seed() -> list[dict]`, `project(p,role) -> dict` derives stage/ready/owner/blocker and redacts. `apply(s,p,role,action,value) -> str` mutates one person, appends safe history via `record(s,p,actor,action,detail,step)` exported; raise ValueError on invalid, PermissionError on forbidden. Lead API owns role scope, channel, version, pause, persistence, clock, policy, assistant, adapter jobs, increments person version after apply. s contains fields above incl clock (YYYY-MM-DD) and reviewer. For domain automatic timer work expose `tick(s,p)->bool` updates welcome/day30 and records when clock permits, true if changed. No global clock mutation.

Actions: hr `launch`, `accept` (labelled replay fixture for unstarted pending after date review), `remind`; hr/joiner `correct` value field name, `document` valid|invalid; joiner `notice`, `confirm`; manager `buddy` value Chetan Bedi, `goals` JSON array, `checkin` ISO date; hr/manager/joiner `ticket`, `update` fixed VPN or Sign-in; it `resolve`; admin `card`; hr/reviewer `ctc`, `exception` and finance `payroll` value JSON {outcome:Approved|Declined|Clarification,reason:string}; hr/it/joiner/manager `reconcile`. The simulated provider retains its private receipt after a lost acknowledgement. The assistant can check it and reconcile a delivery report or retry without ordering a second device. `server/commands.py` handles `pause`,`agentPause`,`outage`,`publish`,`dryRun`,`extension`,`advance`,`fault`,`revise`.

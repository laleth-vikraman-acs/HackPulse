import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
let connection: DatabaseSync | undefined;
export function database() {
  if (connection) return connection;
  const file = process.env.DB_FILE || ".data/local.sqlite";
  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.DB_FILE ||
      file.endsWith("local.sqlite") ||
      file.endsWith("fictional.sqlite") ||
      process.env.OTP_PROVIDER === "development")
  )
    throw Error("Configure a dedicated production database and provider");
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec(
    "PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE",
  );
  try {
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (version === 0)
      db.exec(`
CREATE TABLE users(id INTEGER PRIMARY KEY AUTOINCREMENT,role TEXT NOT NULL CHECK(role IN ('citizen','department')), mobile TEXT UNIQUE,verified INTEGER,email TEXT,active INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL,updated INTEGER NOT NULL,last_login INTEGER);
CREATE UNIQUE INDEX dept_email ON users(lower(email)) WHERE role='department';
CREATE TABLE citizen_profiles(uid INTEGER PRIMARY KEY REFERENCES users,reference TEXT UNIQUE NOT NULL,name TEXT NOT NULL,language TEXT NOT NULL,district TEXT);
CREATE TABLE department_profiles(uid INTEGER PRIMARY KEY REFERENCES users,login TEXT COLLATE NOCASE UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL,position TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE consent_records(uid INTEGER PRIMARY KEY REFERENCES users,accepted INTEGER NOT NULL,at INTEGER NOT NULL);
CREATE TABLE sessions(token TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users,expires INTEGER NOT NULL);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE verification_challenges(id TEXT PRIMARY KEY,binding TEXT UNIQUE NOT NULL,mobile TEXT UNIQUE NOT NULL,purpose TEXT NOT NULL,provider TEXT NOT NULL,profile TEXT,service TEXT,sid TEXT,proof TEXT,attempts INTEGER DEFAULT 0,busy INTEGER DEFAULT 0,created INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE authentication_events(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,event TEXT NOT NULL,at INTEGER NOT NULL);
CREATE TABLE limits(bucket TEXT PRIMARY KEY,hits INTEGER NOT NULL,until INTEGER NOT NULL);
PRAGMA user_version=1;`);
    if (version === 0 || version === 1)
      db.exec(`
CREATE TABLE properties(
 seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT UNIQUE NOT NULL,uid INTEGER NOT NULL REFERENCES users,
 state TEXT NOT NULL CHECK(state IN ('draft','saved','archived')),identity TEXT,step INTEGER NOT NULL,
 version INTEGER NOT NULL,service TEXT,details TEXT NOT NULL,demo TEXT NOT NULL,updated INTEGER NOT NULL,
 UNIQUE(uid,id));
CREATE UNIQUE INDEX same_interest ON properties(uid,identity) WHERE state!='archived' AND identity IS NOT NULL;
CREATE INDEX by_citizen ON properties(uid,state,updated);
CREATE TABLE property_documents(id TEXT PRIMARY KEY,uid INTEGER NOT NULL,pid TEXT NOT NULL,kind TEXT NOT NULL,mime TEXT NOT NULL,hash TEXT NOT NULL,bytes BLOB NOT NULL,records TEXT NOT NULL,created INTEGER NOT NULL,active INTEGER DEFAULT 1,FOREIGN KEY(uid,pid) REFERENCES properties(uid,id));
CREATE UNIQUE INDEX unique_copy ON property_documents(pid,hash) WHERE active=1;
CREATE TABLE property_disputes(pid TEXT REFERENCES properties(id),verdict TEXT NOT NULL,affected TEXT NOT NULL,note TEXT,reported TEXT NOT NULL,created INTEGER NOT NULL);
CREATE TABLE property_events(pid TEXT REFERENCES properties(id),event TEXT NOT NULL,at INTEGER NOT NULL);
CREATE TABLE property_services(pid TEXT REFERENCES properties(id),service TEXT NOT NULL,opened INTEGER NOT NULL,application TEXT,PRIMARY KEY(pid,service));
CREATE TABLE location_imports(id TEXT PRIMARY KEY,metadata TEXT NOT NULL);
CREATE TABLE demo_catalog(number TEXT,sub TEXT,PRIMARY KEY(number,sub));
PRAGMA user_version=2;`);
    if (Number(version) < 3)
      db.exec(`
ALTER TABLE property_documents ADD COLUMN quality TEXT;
ALTER TABLE property_documents ADD COLUMN filename TEXT;
ALTER TABLE property_documents ADD COLUMN sealed INTEGER DEFAULT 0;
CREATE TABLE applications(id TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users,pid TEXT,service TEXT NOT NULL,status TEXT NOT NULL,version INTEGER NOT NULL,form TEXT NOT NULL,place TEXT,updated INTEGER NOT NULL,submitted INTEGER,ref TEXT UNIQUE,snapshot TEXT,FOREIGN KEY(uid,pid) REFERENCES properties(uid,id));
CREATE INDEX requests_by_user ON applications(uid,updated);
CREATE TABLE evidence(id TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users,origin TEXT NOT NULL REFERENCES applications,pid TEXT REFERENCES properties(id),kind TEXT NOT NULL,name TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL,hash TEXT NOT NULL,quality TEXT NOT NULL,bytes BLOB NOT NULL,created INTEGER NOT NULL,previous TEXT,UNIQUE(uid,hash));
CREATE TABLE application_documents(aid TEXT REFERENCES applications,doc TEXT,kind TEXT,PRIMARY KEY(aid,doc,kind));
CREATE TABLE application_events(aid TEXT REFERENCES applications,event TEXT NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL,doc TEXT);
CREATE TABLE notifications(uid INTEGER REFERENCES users,aid TEXT REFERENCES applications,event TEXT,at INTEGER);
CREATE TABLE review_queue(seq INTEGER PRIMARY KEY AUTOINCREMENT,aid TEXT UNIQUE REFERENCES applications,reviewer TEXT,started INTEGER);
CREATE TRIGGER preserve_snapshot BEFORE UPDATE OF form,place,submitted,snapshot,ref,pid,service ON applications WHEN OLD.submitted IS NOT NULL BEGIN SELECT RAISE(ABORT,'immutable'); END;
PRAGMA user_version=3;`);
    if (Number(version) < 4)
      db.exec(`
CREATE TABLE processing(id TEXT PRIMARY KEY,uid INTEGER REFERENCES users,doc TEXT,hash TEXT,settings TEXT,state TEXT,total INTEGER,cursor INTEGER,attempt INTEGER,updated INTEGER,lease TEXT,UNIQUE(uid,doc,hash,settings));
CREATE INDEX work ON processing(state,updated);
CREATE TABLE analysis_pages(job TEXT REFERENCES processing ON DELETE CASCADE,page INTEGER,result BLOB,image BLOB,created INTEGER,PRIMARY KEY(job,page));
CREATE TABLE processing_log(job TEXT REFERENCES processing ON DELETE CASCADE,page INTEGER,state TEXT,at INTEGER);
CREATE TABLE annotations(id TEXT PRIMARY KEY,uid INTEGER REFERENCES users,actor INTEGER REFERENCES users,doc TEXT,scope TEXT,job TEXT REFERENCES processing,page INTEGER,field TEXT,payload BLOB,status TEXT,at INTEGER);
CREATE TABLE discussions(actor INTEGER REFERENCES users,scope TEXT,docs TEXT,payload BLOB,at INTEGER);
CREATE TABLE ai_consents(actor INTEGER REFERENCES users,scope TEXT,docs TEXT,page INTEGER,provider TEXT,at INTEGER);
CREATE TABLE worker_health(singleton INTEGER PRIMARY KEY,details TEXT,at INTEGER);
PRAGMA user_version=4;`);
    if (Number(version) < 5)
      db.exec(`
ALTER TABLE evidence RENAME TO old_evidence;
CREATE TABLE evidence(id TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users,origin TEXT REFERENCES applications,pid TEXT REFERENCES properties(id),kind TEXT NOT NULL,name TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL,hash TEXT NOT NULL,quality TEXT NOT NULL,bytes BLOB NOT NULL,created INTEGER NOT NULL,previous TEXT,UNIQUE(uid,hash));
INSERT INTO evidence SELECT * FROM old_evidence;
DROP TABLE old_evidence;
CREATE TABLE citizen_preferences(uid INTEGER PRIMARY KEY REFERENCES users, prefs TEXT NOT NULL);
CREATE TABLE information_requests(id TEXT PRIMARY KEY,aid TEXT NOT NULL REFERENCES applications,kind TEXT,category TEXT,reason TEXT,instructions TEXT,deadline TEXT,priority TEXT,created INTEGER,reviewer TEXT,accepted INTEGER,previous TEXT REFERENCES information_requests);
CREATE INDEX questions ON information_requests(aid,created);
CREATE TABLE information_responses(question TEXT PRIMARY KEY REFERENCES information_requests,mode TEXT,answer BLOB,doc TEXT,at INTEGER);
CREATE TABLE vault_labels(uid INTEGER REFERENCES users,doc TEXT PRIMARY KEY,label TEXT,pid TEXT REFERENCES properties);
CREATE TABLE citizen_family(uid INTEGER REFERENCES users,id TEXT PRIMARY KEY,details BLOB,doc TEXT);
CREATE TABLE report_publications(aid TEXT PRIMARY KEY REFERENCES applications,body BLOB,published INTEGER);
CREATE TABLE citizen_chats(uid INTEGER REFERENCES users,id TEXT,at INTEGER,content BLOB);
CREATE INDEX private_chats ON citizen_chats(uid,at);
ALTER TABLE notifications ADD COLUMN seen INTEGER DEFAULT 0;
ALTER TABLE notifications ADD COLUMN target TEXT;
ALTER TABLE notifications ADD COLUMN dedup TEXT;
CREATE UNIQUE INDEX distinct_notices ON notifications(uid,dedup);
CREATE INDEX inbox ON notifications(uid,seen,at);
CREATE INDEX document_links ON application_documents(doc);
CREATE INDEX timeline ON application_events(aid,at);
CREATE INDEX job_lookup ON processing(uid,doc,updated);
CREATE TRIGGER property_notice AFTER INSERT ON property_events WHEN coalesce((SELECT json_extract(prefs,'$.quiet') FROM citizen_preferences JOIN properties USING(uid) WHERE properties.id=NEW.pid),0)=0 BEGIN
INSERT OR IGNORE INTO notifications(uid,event,at,target,dedup) SELECT uid,'PROPERTY',NEW.at,NEW.pid,'p'||NEW.rowid FROM properties WHERE id=NEW.pid;
END;
CREATE TRIGGER security_notice AFTER INSERT ON authentication_events WHEN NEW.event='signed_in' AND EXISTS(SELECT 1 FROM citizen_profiles WHERE uid=NEW.uid) BEGIN
INSERT INTO notifications(uid,event,at,dedup) VALUES(NEW.uid,'SECURITY',NEW.at,'s'||NEW.id);
END;
CREATE TRIGGER analysis_notice AFTER UPDATE OF state ON processing WHEN NEW.state IN ('COMPLETED','PARTIALLY_COMPLETED','FAILED') AND NEW.state!=OLD.state BEGIN
INSERT OR IGNORE INTO notifications(uid,event,at,target,dedup) SELECT NEW.uid,NEW.state,NEW.updated,NEW.doc,'ai'||NEW.id||NEW.state WHERE NEW.state!='COMPLETED' OR coalesce((SELECT json_extract(prefs,'$.quiet') FROM citizen_preferences WHERE uid=NEW.uid),0)=0;
INSERT INTO application_events SELECT DISTINCT aid,NEW.state,'system',NEW.updated,NEW.doc FROM application_documents WHERE doc=NEW.doc AND NOT EXISTS(SELECT 1 FROM application_events e WHERE e.aid=application_documents.aid AND e.event=NEW.state AND e.doc=NEW.doc AND e.at=NEW.updated);
END;
PRAGMA user_version=5;`);
    if (Number(version) < 6)
      db.exec(`
CREATE TABLE investigations(id TEXT PRIMARY KEY,aid TEXT NOT NULL REFERENCES applications,version INTEGER NOT NULL,officer TEXT NOT NULL,state TEXT NOT NULL,stage TEXT NOT NULL,mode TEXT NOT NULL,created INTEGER,updated INTEGER,retries INTEGER DEFAULT 0,steps INTEGER DEFAULT 0,deadline INTEGER,lease TEXT,expires INTEGER,memory BLOB,UNIQUE(aid,version));
CREATE UNIQUE INDEX one_active_run ON investigations(aid) WHERE state IN ('QUEUED','PLANNING','RUNNING','VALIDATING','PAUSED');
CREATE INDEX scheduled ON investigations(state,updated);
CREATE TABLE investigation_log(seq INTEGER PRIMARY KEY,rid TEXT REFERENCES investigations,agent TEXT,tool TEXT,outcome TEXT,elapsed INTEGER,at INTEGER,summary TEXT);
CREATE INDEX audit_by_run ON investigation_log(rid,seq);
CREATE TABLE officer_actions(seq INTEGER PRIMARY KEY,aid TEXT REFERENCES applications,rid TEXT REFERENCES investigations,subject TEXT,officer TEXT,prior TEXT,decision TEXT,at INTEGER,payload BLOB);
CREATE INDEX review_by_case ON officer_actions(aid,seq);
CREATE TABLE investigation_changes(aid TEXT PRIMARY KEY REFERENCES applications,cause TEXT,at INTEGER);
CREATE TABLE investigation_requests(question TEXT PRIMARY KEY REFERENCES information_requests,rid TEXT REFERENCES investigations,subject TEXT,UNIQUE(rid,subject));
CREATE TRIGGER reinvestigate AFTER INSERT ON information_responses BEGIN
INSERT OR REPLACE INTO investigation_changes SELECT q.aid,NEW.question,NEW.at FROM information_requests q WHERE q.id=NEW.question AND EXISTS(SELECT 1 FROM investigations i WHERE i.aid=q.aid AND state!='CANCELLED');
END;
CREATE TABLE investigation_worker(id INTEGER PRIMARY KEY,at INTEGER);
PRAGMA user_version=6;`);
    if (Number(version) < 7)
      db.exec(`
CREATE TABLE risk_config(version TEXT PRIMARY KEY,settings TEXT NOT NULL);
CREATE TABLE risk_assessments(rid TEXT PRIMARY KEY REFERENCES investigations,aid TEXT REFERENCES applications,version INTEGER,at INTEGER,config TEXT REFERENCES risk_config,summary BLOB NOT NULL,UNIQUE(aid,version));
CREATE TABLE risk_matches(rid TEXT REFERENCES investigations,other TEXT REFERENCES applications,token TEXT,kind TEXT,PRIMARY KEY(rid,other));
CREATE TRIGGER risk_actions AFTER INSERT ON officer_actions WHEN NEW.decision IN ('DISMISSED','RESOLVED','CORRECTED','UNREADABLE','MATCHED','REJECTED') OR (NEW.decision='CONFIRMED' AND (NEW.subject LIKE 'copy-%' OR NEW.subject LIKE '%:kind')) BEGIN
INSERT OR REPLACE INTO investigation_changes SELECT NEW.aid,NEW.decision,NEW.at WHERE EXISTS(SELECT 1 FROM investigations WHERE aid=NEW.aid);
END;
CREATE TRIGGER risk_notes AFTER INSERT ON annotations WHEN NEW.status='accepted' BEGIN
INSERT OR REPLACE INTO investigation_changes SELECT DISTINCT i.aid,'correction',NEW.at FROM investigations i JOIN application_documents d ON d.aid=i.aid WHERE i.aid=NEW.scope AND d.doc=NEW.doc;
END;
CREATE TRIGGER risk_updated AFTER UPDATE OF status ON annotations WHEN NEW.status='accepted' AND OLD.status!='accepted' BEGIN
INSERT OR REPLACE INTO investigation_changes SELECT DISTINCT i.aid,'correction',NEW.at FROM investigations i JOIN application_documents d ON d.aid=i.aid WHERE i.aid=NEW.scope AND d.doc=NEW.doc;
END;
CREATE TRIGGER risk_pages AFTER UPDATE OF state ON processing WHEN NEW.state IN ('COMPLETED','PARTIALLY_COMPLETED') AND OLD.state!=NEW.state BEGIN
INSERT OR REPLACE INTO investigation_changes SELECT DISTINCT i.aid,'readings',NEW.updated FROM investigations i JOIN application_documents d ON d.aid=i.aid WHERE d.doc=NEW.doc AND i.version=(SELECT max(version) FROM investigations WHERE aid=i.aid) AND i.stage NOT IN ('master','plan','document');
END;
PRAGMA user_version=7;`);
    if (Number(version) < 8)
      db.exec(`
CREATE INDEX notices_by_case ON notifications(aid,uid,seen);
CREATE INDEX notices_recent ON notifications(uid,at);
CREATE INDEX assignment ON review_queue(reviewer,aid);
CREATE INDEX decisions_by_subject ON officer_actions(aid,subject,seq);
CREATE INDEX recent_events ON application_events(at,aid);
CREATE INDEX recent_logs ON investigation_log(at,rid);
CREATE INDEX leased_jobs ON processing(updated) WHERE lease IS NOT NULL;
CREATE INDEX leased_runs ON investigations(expires) WHERE expires IS NOT NULL;
CREATE INDEX property_history ON property_events(pid,at);
PRAGMA user_version=8;`);
    if (Number(version) < 9)
      db.exec(`
CREATE TABLE land_events(seq INTEGER PRIMARY KEY,aid TEXT NOT NULL REFERENCES applications,kind TEXT NOT NULL,actor TEXT NOT NULL,at INTEGER NOT NULL,body BLOB NOT NULL);
CREATE INDEX land_case ON land_events(aid,kind,seq);
CREATE TABLE land_shares(id TEXT PRIMARY KEY,aid TEXT NOT NULL REFERENCES applications,token TEXT UNIQUE,expires INTEGER NOT NULL,recipient INTEGER REFERENCES users,status TEXT NOT NULL,scope BLOB NOT NULL);
CREATE INDEX shared_case ON land_shares(aid);
CREATE TABLE land_files(id TEXT PRIMARY KEY,aid TEXT NOT NULL REFERENCES applications,hash TEXT NOT NULL,mime TEXT NOT NULL,bytes BLOB NOT NULL);
CREATE TABLE land_visits(aid TEXT PRIMARY KEY REFERENCES applications,inspector TEXT,state TEXT NOT NULL,version INTEGER NOT NULL,boundary INTEGER NOT NULL);
CREATE INDEX field_assignment ON land_visits(inspector);
CREATE TABLE land_reports(id TEXT PRIMARY KEY,aid TEXT NOT NULL REFERENCES applications,version INTEGER NOT NULL,at INTEGER NOT NULL,hash TEXT NOT NULL,bytes BLOB NOT NULL,UNIQUE(aid,version));
PRAGMA user_version=9;`);
    else if (version !== 9) throw Error("Unknown database version");
    db.exec("COMMIT");
    connection = db;
    return db;
  } catch (e) {
    db.exec("ROLLBACK");
    db.close();
    throw e;
  }
}
export const run = (sql: string, ...params: SQLInputValue[]) =>
  database()
    .prepare(sql)
    .run(...params);
export const one = (sql: string, ...params: SQLInputValue[]) =>
  database()
    .prepare(sql)
    .get(...params);
export function transaction<T>(fn: () => T) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

#![allow(non_camel_case_types, unused_variables, unused_imports, dead_code)]
pub use ::ndata::dataobject::DataObject;
pub use ::ndata::dataarray::DataArray;
pub use ::ndata::databytes::DataBytes;
pub use ::ndata::data::Data;

<<<<<<< HEAD
pub mod agent {
    pub mod agent {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod llm {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn ask_llm(prompt: String, system_prompt: Data) -> String {
            let mut d = DataObject::new();
            d.put_string("prompt", &prompt);
            d.set_property("system_prompt", system_prompt);
            ::flowlang::rustcmd::RustCmd::call("rjuoqv19e8fc5c83ft4", d).get_string("a")
        }

        pub fn tool_loop(prompt: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("prompt", &prompt);
            ::flowlang::rustcmd::RustCmd::call("lnmvtl19edbeb72a7tc3a", d).get_object("a")
        }

        pub fn chat_llm(messages: DataArray, tools: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_array("messages", messages);
            d.put_array("tools", tools);
            ::flowlang::rustcmd::RustCmd::call("ytohmk19f70b2c09ck7ce2", d).get_object("a")
        }

        pub fn claude_code(messages: DataArray, tools: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_array("messages", messages);
            d.put_array("tools", tools);
            ::flowlang::rustcmd::RustCmd::call("mqghlt1a00a71c647q1", d).get_object("a")
        }

    }
    pub mod plugin {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn control_query(message: String, context: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_string("message", &message);
            d.put_object("context", context);
            ::flowlang::rustcmd::RustCmd::call("innxiu19ebbb8efe6yfdf", d).get_string("a")
        }

        pub fn list_tools() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("sroyxx19ebde8708fk14aa", d).get_object("a")
        }

        pub fn describe_command(command_name: String, lang: String, returntype: String, groups: String, params: DataArray, imports: String, code: String, current_description: String) -> String {
            let mut d = DataObject::new();
            d.put_string("command_name", &command_name);
            d.put_string("lang", &lang);
            d.put_string("returntype", &returntype);
            d.put_string("groups", &groups);
            d.put_array("params", params);
            d.put_string("imports", &imports);
            d.put_string("code", &code);
            d.put_string("current_description", &current_description);
            ::flowlang::rustcmd::RustCmd::call("ktoprh19ec10b7907k1b87", d).get_string("a")
        }

    }
    pub mod scratch {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn eval_pshkms19ee68b2a1ct46() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ukvisj19ee68b2a21o48", d).get_object("a")
        }

    }
    pub mod agentloop {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn get_auto_approve() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ygtyyt1a0b6a79f48i2d7", d).get_object("a")
        }

        pub fn get_tool_budget() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vpiuwl1a0b6b267c5p2fd", d).get_object("a")
        }

    }
    pub mod agentprompt {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod memory {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod archivist {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn log_turn(venue: String, ask: String, reply: String, tools: String, author: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("venue", &venue);
            d.put_string("ask", &ask);
            d.put_string("reply", &reply);
            d.put_string("tools", &tools);
            d.put_string("author", &author);
            ::flowlang::rustcmd::RustCmd::call("zktsrl19fb904ad42r2", d).get_object("a")
        }

        pub fn consolidate() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lwzzvz19fb904b9f0m4", d).get_object("a")
        }

        pub fn queue_status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("grkhrm19fb91df28dj1", d).get_object("a")
        }

        pub fn remember(lib: String, domain: String, entry: DataObject, author: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("domain", &domain);
            d.put_object("entry", entry);
            d.put_string("author", &author);
            ::flowlang::rustcmd::RustCmd::call("kkjzwq19fec41bc01j1", d).get_object("a")
        }

        pub fn promote(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("ovppsz1a001b4abacu1", d).get_object("a")
        }

        pub fn seed_export(domains: String, path: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("domains", &domains);
            d.put_string("path", &path);
            ::flowlang::rustcmd::RustCmd::call("wjrzko1a001b4c938j3", d).get_object("a")
        }

        pub fn bootstrap(path: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("path", &path);
            ::flowlang::rustcmd::RustCmd::call("qxinhl1a001b4d45ei5", d).get_object("a")
        }

        pub fn recall(query: String, domains: String, limit: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("query", &query);
            d.put_string("domains", &domains);
            d.put_int("limit", limit);
            ::flowlang::rustcmd::RustCmd::call("jwluwr1a0063833d7g1", d).get_object("a")
        }

        pub fn adjudicate(lib: String, domain: String, entry: DataObject, author: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("domain", &domain);
            d.put_object("entry", entry);
            d.put_string("author", &author);
            ::flowlang::rustcmd::RustCmd::call("ytjnql1a006791e27h1", d).get_object("a")
        }

        pub fn epistemic_work() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ixhqrg1a0068b1a0cx1", d).get_object("a")
        }

        pub fn decay(lib: String, domain: String, claim: String, author: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("domain", &domain);
            d.put_string("claim", &claim);
            d.put_string("author", &author);
            ::flowlang::rustcmd::RustCmd::call("mttpgg1a0068b31e0u3", d).get_object("a")
        }

        pub fn reverify(limit: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("limit", limit);
            ::flowlang::rustcmd::RustCmd::call("xknmpg1a01a30b0bdw1", d).get_object("a")
        }

        pub fn connect(subject: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("subject", &subject);
            ::flowlang::rustcmd::RustCmd::call("slxnyn1a01a32718ar1", d).get_object("a")
        }

        pub fn wonder() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("thpngr1a01a328e34q1", d).get_object("a")
        }

    }
    pub mod chat {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn upload(filename: String, data_b64: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("filename", &filename);
            d.put_string("data_b64", &data_b64);
            ::flowlang::rustcmd::RustCmd::call("sspmvm1a039233859t28", d).get_object("a")
        }

    }
    pub mod askrow {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod describebtn {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod prompts {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod executive {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn start() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qosmvt1a005283299g2", d).get_object("a")
        }

        pub fn stop() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ivhzuq1a005289448q4", d).get_object("a")
        }

        pub fn status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("posxgg1a005289fd4u6", d).get_object("a")
        }

        pub fn perceive(perception: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("perception", perception);
            ::flowlang::rustcmd::RustCmd::call("rstxhp1a00528ab29h8", d).get_object("a")
        }

        pub fn set_drive(acts_per_hour: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("acts_per_hour", acts_per_hour);
            ::flowlang::rustcmd::RustCmd::call("yhmiqo1a0068b5d24m5", d).get_object("a")
        }

        pub fn salience_log() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pqphsl1a0069ec4b0j1", d).get_object("a")
        }

        pub fn consolidate_room(min_quiet_s: i64, window: i64, budget: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("min_quiet_s", min_quiet_s);
            d.put_int("window", window);
            d.put_int("budget", budget);
            ::flowlang::rustcmd::RustCmd::call("qimijq1a01a19edbdl1", d).get_object("a")
        }

    }
    pub mod sensor {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn start() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("spjnyl1a00643ca37w2", d).get_object("a")
        }

        pub fn stop() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mlmloh1a00643d901g4", d).get_object("a")
        }

        pub fn status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("shvpqu1a00643e6b2p6", d).get_object("a")
        }

        pub fn system_sense() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("huqsxm1a01a171a3fv1", d).get_object("a")
        }

        pub fn git_sense() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tlurvg1a0245e69c0t1", d).get_object("a")
        }

    }
    pub mod model {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn salience(perception: DataObject, context: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("perception", perception);
            d.put_object("context", context);
            ::flowlang::rustcmd::RustCmd::call("gkrolu1a007e29aaeq2", d).get_object("a")
        }

        pub fn service_status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("smkzti1a007e309a2z4", d).get_object("a")
        }

        pub fn curriculum_export(path: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("path", &path);
            ::flowlang::rustcmd::RustCmd::call("uvwngs1a007e317dfx6", d).get_object("a")
        }

        pub fn bootstrap() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mmgqil1a007f2ef9dz1", d).get_object("a")
        }

        pub fn train_status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qmlyql1a00b6e9588w1", d).get_object("a")
        }

        pub fn get_settings() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pvstyk1a00b6edc7fo3", d).get_object("a")
        }

        pub fn set_setting(key: String, value: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("key", &key);
            d.put_string("value", &value);
            ::flowlang::rustcmd::RustCmd::call("snntws1a00b6eeefbp5", d).get_object("a")
        }

        pub fn promote_pointer() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("rvkipx1a00b6f02c0y7", d).get_object("a")
        }

        pub fn metrics() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xwjiht1a00b8b4d59o1", d).get_object("a")
        }

        pub fn service_stop() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tqqiiv1a00f530e92n1", d).get_object("a")
        }

        pub fn user_promote() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pigtxk1a01099f7fby1", d).get_object("a")
        }

        pub fn user_rollback() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hjuwvn1a0109a1288u3", d).get_object("a")
        }

        pub fn persona_rederive() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("wwhrxv1a01124a788x1", d).get_object("a")
        }

        pub fn persona_read() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("uwlztr1a0113e5c0fn1", d).get_object("a")
        }

        pub fn persona_write(content: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("content", &content);
            ::flowlang::rustcmd::RustCmd::call("pyxiiz1a0113e7d1eu3", d).get_object("a")
        }

        pub fn import(name: String, source: String, backend: String, anchor: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("source", &source);
            d.put_string("backend", &backend);
            d.put_string("anchor", &anchor);
            ::flowlang::rustcmd::RustCmd::call("zszomo1a017741685j1", d).get_object("a")
        }

        pub fn models() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("yjmwrj1a0177498a8v1", d).get_object("a")
        }

        pub fn model_remove(name: String, purge: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_boolean("purge", purge);
            ::flowlang::rustcmd::RustCmd::call("ggojst1a01774ad4dg1", d).get_object("a")
        }

        pub fn resources() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qzikks1a01776d049o1", d).get_object("a")
        }

        pub fn dataset_add(name: String, source: String, kind: String, format: String, holdout_every: i64, mode: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("source", &source);
            d.put_string("kind", &kind);
            d.put_string("format", &format);
            d.put_int("holdout_every", holdout_every);
            d.put_string("mode", &mode);
            ::flowlang::rustcmd::RustCmd::call("srzlok1a0178434d1k1", d).get_object("a")
        }

        pub fn dataset_list() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("iklvto1a017845e1ar1", d).get_object("a")
        }

        pub fn dataset_inspect(name: String, peek: i64, verify: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_int("peek", peek);
            d.put_boolean("verify", verify);
            ::flowlang::rustcmd::RustCmd::call("uvqhnt1a0178473cbm1", d).get_object("a")
        }

        pub fn dataset_snapshot(name: String, snapshot_name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("snapshot_name", &snapshot_name);
            ::flowlang::rustcmd::RustCmd::call("jimxoz1a0178489a2h1", d).get_object("a")
        }

        pub fn dataset_derive(name: String, out_name: String, transform: String, limit: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("out_name", &out_name);
            d.put_string("transform", &transform);
            d.put_int("limit", limit);
            ::flowlang::rustcmd::RustCmd::call("oopiwl1a01784a023z1", d).get_object("a")
        }

        pub fn dataset_remove(name: String, purge: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_boolean("purge", purge);
            ::flowlang::rustcmd::RustCmd::call("rvjoug1a01787534du1", d).get_object("a")
        }

        pub fn adapter_derive(name: String, dataset: String, base: String, targets: String, rank: i64, steps: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("dataset", &dataset);
            d.put_string("base", &base);
            d.put_string("targets", &targets);
            d.put_int("rank", rank);
            d.put_int("steps", steps);
            ::flowlang::rustcmd::RustCmd::call("uglrzs1a017b4932dm1", d).get_object("a")
        }

        pub fn adapter_apply(name: String, on: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_boolean("on", on);
            ::flowlang::rustcmd::RustCmd::call("rzrtvh1a017b4aa9ez1", d).get_object("a")
        }

        pub fn adapters() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("zwhrqp1a017b4c175s1", d).get_object("a")
        }

        pub fn adapter_delete(name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            ::flowlang::rustcmd::RustCmd::call("rpszoz1a017b4d8cez1", d).get_object("a")
        }

        pub fn recipe_author(name: String, base: String, mix: String, posture: String, steps: i64, lr: String, evals: String, notes: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("base", &base);
            d.put_string("mix", &mix);
            d.put_string("posture", &posture);
            d.put_int("steps", steps);
            d.put_string("lr", &lr);
            d.put_string("evals", &evals);
            d.put_string("notes", &notes);
            ::flowlang::rustcmd::RustCmd::call("goumpq1a01926744cg1", d).get_object("a")
        }

        pub fn recipe_clone(name: String, from: String, edits: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("from", &from);
            d.put_object("edits", edits);
            ::flowlang::rustcmd::RustCmd::call("jnhhkw1a01926c03eu1", d).get_object("a")
        }

        pub fn recipes() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("nonruq1a01926d805k1", d).get_object("a")
        }

        pub fn recipe_remove(name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            ::flowlang::rustcmd::RustCmd::call("wyhpqs1a01926eea0z1", d).get_object("a")
        }

        pub fn experiment(name: String, control: String, variant: String, budget_steps: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("control", &control);
            d.put_string("variant", &variant);
            d.put_int("budget_steps", budget_steps);
            ::flowlang::rustcmd::RustCmd::call("rzkmjv1a01927050dt1", d).get_object("a")
        }

        pub fn experiments() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("jypzzo1a019271a79o1", d).get_object("a")
        }

        pub fn sft_run(name: String, dataset: String, base: String, rank: i64, steps: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("dataset", &dataset);
            d.put_string("base", &base);
            d.put_int("rank", rank);
            d.put_int("steps", steps);
            ::flowlang::rustcmd::RustCmd::call("uoioiv1a01938479ci1", d).get_object("a")
        }

        pub fn sft_promote(checkpoint: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("checkpoint", &checkpoint);
            ::flowlang::rustcmd::RustCmd::call("zzzosn1a019385f6fn1", d).get_object("a")
        }

        pub fn dataset_feed(name: String, kind: String, lines: String, lineage: String, provenance: String, holdout_every: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("kind", &kind);
            d.put_string("lines", &lines);
            d.put_string("lineage", &lineage);
            d.put_string("provenance", &provenance);
            d.put_int("holdout_every", holdout_every);
            ::flowlang::rustcmd::RustCmd::call("vvhumz1a019d18b18t1", d).get_object("a")
        }

        pub fn why_harvest(source: String, repo_path: String, limit: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("source", &source);
            d.put_string("repo_path", &repo_path);
            d.put_int("limit", limit);
            ::flowlang::rustcmd::RustCmd::call("gnvkzr1a01a0b0e05g1", d).get_object("a")
        }

        pub fn harvest_report(window_days: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("window_days", window_days);
            ::flowlang::rustcmd::RustCmd::call("hgkzok1a01a3db91ck1", d).get_object("a")
        }

    }
    pub mod msg {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn put(role: String, venue: String, content: String, entity: String, provenance: String, id: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("role", &role);
            d.put_string("venue", &venue);
            d.put_string("content", &content);
            d.put_string("entity", &entity);
            d.put_string("provenance", &provenance);
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("mhtnxo1a019c47805n1", d).get_object("a")
        }

        pub fn get(id: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("qhtrpu1a019c59f5ep1", d).get_object("a")
        }

        pub fn recent(venue: String, limit: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("venue", &venue);
            d.put_int("limit", limit);
            ::flowlang::rustcmd::RustCmd::call("qvoxjm1a019c5b988h1", d).get_object("a")
        }

        pub fn expand_clipped(fragment: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("fragment", &fragment);
            ::flowlang::rustcmd::RustCmd::call("pzrpnp1a0b6e1cc06q9d", d).get_object("a")
        }

    }
    pub mod context {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn assemble(purpose: String, subject: String, budget: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("purpose", &purpose);
            d.put_string("subject", &subject);
            d.put_int("budget", budget);
            ::flowlang::rustcmd::RustCmd::call("qszxrr1a019d94db9r1", d).get_object("a")
        }

    }
    pub mod tools {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn ssh_run(host: String, cmd: String, timeout_secs: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("host", &host);
            d.put_string("cmd", &cmd);
            d.put_int("timeout_secs", timeout_secs);
            ::flowlang::rustcmd::RustCmd::call("lqmggg1a038e57681y2", d).get_object("a")
        }

        pub fn rsync_push(host: String, src: String, dst: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("host", &host);
            d.put_string("src", &src);
            d.put_string("dst", &dst);
            ::flowlang::rustcmd::RustCmd::call("mwqqpm1a038e5b92dn4", d).get_object("a")
        }

    }
    pub mod plan {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn board() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hgqxqv1a03a50c89cw8", d).get_object("a")
        }

        pub fn move_item(claim: String, lifecycle: String, base: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("claim", &claim);
            d.put_string("lifecycle", &lifecycle);
            d.put_string("base", &base);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ijyjoz1a03a510268ta", d).get_object("a")
        }

        pub fn add_item(claim: String, detail: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("claim", &claim);
            d.put_string("detail", &detail);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("uyunpg1a03a5137c3yc", d).get_object("a")
        }

    }
    pub mod browser {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn eval(js: String, timeout_ms: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("js", &js);
            d.put_int("timeout_ms", timeout_ms);
            ::flowlang::rustcmd::RustCmd::call("xhuqpr1a03b7fe957i8", d).get_object("a")
        }

        pub fn open(url: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            ::flowlang::rustcmd::RustCmd::call("jqgspz1a03b805a1bja", d).get_object("a")
        }

        pub fn goto(url: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            ::flowlang::rustcmd::RustCmd::call("tzwzqk1a03b80b9a5zc", d).get_object("a")
        }

        pub fn text(selector: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("selector", &selector);
            ::flowlang::rustcmd::RustCmd::call("lxgqyp1a03b80e4c0te", d).get_object("a")
        }

        pub fn click(selector: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("selector", &selector);
            ::flowlang::rustcmd::RustCmd::call("igmtmw1a03b810adfk10", d).get_object("a")
        }

        pub fn fill(selector: String, value: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("selector", &selector);
            d.put_string("value", &value);
            ::flowlang::rustcmd::RustCmd::call("nhvyyr1a03b817969g14", d).get_object("a")
        }

        pub fn wait_for(selector: String, timeout_ms: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("selector", &selector);
            d.put_int("timeout_ms", timeout_ms);
            ::flowlang::rustcmd::RustCmd::call("xkiujg1a03b821c3fu16", d).get_object("a")
        }

        pub fn close() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ykmzmg1a03b82db11g1e", d).get_object("a")
        }

        pub fn screenshot(url: String, path: String, width: i64, height: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            d.put_string("path", &path);
            d.put_int("width", width);
            d.put_int("height", height);
            ::flowlang::rustcmd::RustCmd::call("rvuzgy1a03fb16529n1", d).get_object("a")
        }

    }
    pub mod browser_builder {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn builder_status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("gvozsx1a03ddbd726n20", d).get_object("a")
        }

        pub fn set_config(key: String, value: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("key", &key);
            d.put_string("value", &value);
            ::flowlang::rustcmd::RustCmd::call("utnyms1a03ddc23f4y22", d).get_object("a")
        }

        pub fn materialize_kit() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("wtuxuj1a03ddc855aq24", d).get_object("a")
        }

        pub fn apply_patch() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("kzmmqr1a03ddce867n26", d).get_object("a")
        }

        pub fn run_stage(stage: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("stage", &stage);
            ::flowlang::rustcmd::RustCmd::call("qquzjv1a03ddd9cc1y28", d).get_object("a")
        }

        pub fn stage_log(tail_lines: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("tail_lines", tail_lines);
            ::flowlang::rustcmd::RustCmd::call("wkttsj1a03dddee5ek2a", d).get_object("a")
        }

        pub fn stop_build() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tggjti1a03dde0bb4i2c", d).get_object("a")
        }

        pub fn install(mode: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("mode", &mode);
            ::flowlang::rustcmd::RustCmd::call("jnuoor1a03dde99c1l2e", d).get_object("a")
        }

        pub fn repatch() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("uxxoxp1a073004790n1", d).get_object("a")
        }

    }
}

=======
>>>>>>> origin/master
pub mod app {
    pub mod api {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod app {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn apps() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ynjjnl182f0c30c2ej26bb", d).get_array("a")
        }

        pub fn asset(nn_path: String) -> String {
            let mut d = DataObject::new();
            d.put_string("nn_path", &nn_path);
            ::flowlang::rustcmd::RustCmd::call("hxusrn182ebab0fc8o1102", d).get_string("a")
        }

        pub fn assets(lib: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("uirppm183059f5a37z1b0c", d).get_array("a")
        }

        pub fn delete(lib: String, id: String, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("mhnrjq18347bcd5f7t27", d).get_string("a")
        }

        pub fn deletelib(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("hkgorn1834268eb07k1406", d).get_string("a")
        }

        pub fn deviceid() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("jypyqw1836795f8fbn2", d).get_string("a")
        }

        pub fn eventoff(id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("xrysgt18350cb35cet3", d).get_string("a")
        }

        pub fn eventon(id: String, app: String, event: String, cmdlib: String, cmdid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_string("app", &app);
            d.put_string("event", &event);
            d.put_string("cmdlib", &cmdlib);
            d.put_string("cmdid", &cmdid);
            ::flowlang::rustcmd::RustCmd::call("wlnoru18350ecc36cr4", d).get_string("a")
        }

        pub fn events(app: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("app", &app);
            ::flowlang::rustcmd::RustCmd::call("spumvi1834c2cf1e6t2", d).get_array("a")
        }

        pub fn exec(lib: String, id: String, args: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            d.put_object("args", args);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("thoxjp182ee8eaebdt225", d).get_object("a")
        }

        pub fn jsapi(nn_path: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_path", &nn_path);
            ::flowlang::rustcmd::RustCmd::call("zmzwjn182ee9c7f0ar314", d).get_object("a")
        }

        pub fn libs() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vtnluk1834262fb3fl137e", d).get_array("a")
        }

        pub fn login(user: String, pass: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("user", &user);
            d.put_string("pass", &pass);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ztizvj182ee99186cp2d2", d).get_object("a")
        }

        pub fn newlib(lib: String, readers: DataArray, writers: DataArray) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_array("readers", readers);
            d.put_array("writers", writers);
            ::flowlang::rustcmd::RustCmd::call("stskpj183421d8115xd3f", d).get_string("a")
        }

        pub fn read(lib: String, id: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("nyzimq182eabf7339p7c5", d).get_object("a")
        }

        pub fn settings(settings: Data) -> DataObject {
            let mut d = DataObject::new();
            d.set_property("settings", settings);
            ::flowlang::rustcmd::RustCmd::call("knhvsn182f9997b1dxd04", d).get_object("a")
        }

        pub fn spawn(lib: String, ctl: String, cmd: String, args: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            ::flowlang::rustcmd::RustCmd::call("tvigvw19268109f0fg2a60", d).get_object("a")
        }

        pub fn timeroff(id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("hompli1835678a4efz2", d).get_string("a")
        }

        pub fn timeron(id: String, data: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("spjvvp183568021f1o2", d).get_string("a")
        }

        pub fn uninstall(app: String) -> String {
            let mut d = DataObject::new();
            d.put_string("app", &app);
            ::flowlang::rustcmd::RustCmd::call("gttrqg18303bc96c9w898", d).get_string("a")
        }

        pub fn unique_session_id() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ynpmir183479da2b9r25f8", d).get_string("a")
        }

        pub fn write(lib: String, id: Data, data: DataObject, readers: Data, writers: Data, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.set_property("id", id);
            d.put_object("data", data);
            d.set_property("readers", readers);
            d.set_property("writers", writers);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("yjjxqk18303e75f8atb5a", d).get_object("a")
        }

    }
    pub mod appcard {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod appinfo {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod dial {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod list {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod list_item {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod login {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod select {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod service {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn init() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mjkrmm183e1fdb2d2r8", d).get_string("a")
        }

        pub fn test_path_traversal() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ixvtqm1a1ee719698y4", d).get_object("a")
        }

    }
    pub mod shape {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod ui {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod ui_reference {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod util {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn hash(file: String) -> String {
            let mut d = DataObject::new();
            d.put_string("file", &file);
            ::flowlang::rustcmd::RustCmd::call("kgkxpw183664f5554q4", d).get_string("a")
        }

        pub fn init() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("thtpku18366290644p4", d).get_string("a")
        }

        pub fn zip(srcdir: String, destfile: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("srcdir", &srcdir);
            d.put_string("destfile", &destfile);
            ::flowlang::rustcmd::RustCmd::call("guuqrj1836147b650zd", d).get_boolean("a")
        }

    }
    pub mod sceneexpr {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod scenetokens {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod scenedoc {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod sceneproject {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod tokens {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod webgl {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod home {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod scenehost {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
}

pub mod dev {
    pub mod dev {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn check(lib: String, ctl: String, cmd: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("gsxkwg184e3fc96f9s2e1", d).get_string("a")
        }

        pub fn compile(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("gjssly1834862d5acg37d9", d).get_object("a")
        }

        pub fn compile_rust() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mhxogz1858786d9e1scf", d).get_string("a")
        }

        pub fn install_lib(uuid: String, lib: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("kqgjmx1840a9081cdh172", d).get_boolean("a")
        }

        pub fn lib_archive(lib: String, version: i64) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_int("version", version);
            ::flowlang::rustcmd::RustCmd::call("uykmrm183dbd15cdeu7b", d).get_string("a")
        }

        pub fn lib_info(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("knwozu1840a764abcu135", d).get_object("a")
        }

        pub fn rebuild_lib(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("yypums1847731c7fap5", d).get_string("a")
        }

        pub fn activate_lib(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("lrgoyo19fe9049accu1", d).get_string("a")
        }

        pub fn crate_versions() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("wysojo1a052c43c59ha", d).get_object("a")
        }

        pub fn update_crates(flowlang: String, ndata: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("flowlang", &flowlang);
            d.put_string("ndata", &ndata);
            ::flowlang::rustcmd::RustCmd::call("mzhpqp1a052c4c270sc", d).get_object("a")
        }

        pub fn update_crates_status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("nxnqxj1a052c503b6ke", d).get_object("a")
        }

        pub fn restart_instance() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("zosxwm1a052c55690j10", d).get_string("a")
        }

        pub fn hard_reset(url: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            ::flowlang::rustcmd::RustCmd::call("lwnwig1a052f17ecdt4", d).get_object("a")
        }

        pub fn materialize_apps(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("xoxqhg1a1d58553dcz1", d).get_object("a")
        }

        pub fn refresh_apps(lib: String, apps: DataArray, removed: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_array("apps", apps);
            d.put_array("removed", removed);
            ::flowlang::rustcmd::RustCmd::call("ztrojz1a1fa186c0ex1", d).get_object("a")
        }

        pub fn fetch_lib(uuid: String, lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("upgtwj1a24327c7c7n1", d).get_object("a")
        }

        pub fn activate_libs(libs: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_array("libs", libs);
            ::flowlang::rustcmd::RustCmd::call("ovuvtu1a24328d6c0w5", d).get_object("a")
        }

    }
    pub mod editcommand {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn compile_command(lib: String, control_name: String, cmd_name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("control_name", &control_name);
            d.put_string("cmd_name", &cmd_name);
            ::flowlang::rustcmd::RustCmd::call("wmjmsm19e30a16655r3439", d).get_object("a")
        }

        pub fn delete_command(lib: String, control_id: String, cmd_id: String, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("control_id", &control_id);
            d.put_string("cmd_id", &cmd_id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("zjkntl19e309a2635o3426", d).get_string("a")
        }

        pub fn save_command(lib: String, cmd_id: String, lang: String, code: String, imports: String, returntype: String, params: DataArray, desc: String, groups: String, readers: DataArray, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("cmd_id", &cmd_id);
            d.put_string("lang", &lang);
            d.put_string("code", &code);
            d.put_string("imports", &imports);
            d.put_string("returntype", &returntype);
            d.put_array("params", params);
            d.put_string("desc", &desc);
            d.put_string("groups", &groups);
            d.put_array("readers", readers);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("yqvnwh19e30916b04l3410", d).get_string("a")
        }

        pub fn read_command(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("hkhmnw19e55777c46x41", d).get_object("a")
        }

        pub fn lookup_cmd_id(lib: String, ctl: String, cmd: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("vpqniv19e558047aeo59", d).get_string("a")
        }

    }
    pub mod editcontrol {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn add_component(lib: String, control_id: String, component_type: String, name: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("control_id", &control_id);
            d.put_string("component_type", &component_type);
            d.put_string("name", &name);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ywmyvk19e2d0d215ai2c5b", d).get_object("a")
        }

        pub fn appdata(data: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("vsxqui18332a86185i159", d).get_object("a")
        }

        pub fn get_control(lib: String, id: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("ljxttx19e2c502d8bg2ab1", d).get_object("a")
        }

        pub fn get_publish_context(lib: String, control_id: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("control_id", &control_id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("lhknos19e2d258cb6w2c94", d).get_object("a")
        }

        pub fn lookup_id(lib: String, name: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("name", &name);
            ::flowlang::rustcmd::RustCmd::call("ggkslj19e2c58bb61q2ac8", d).get_string("a")
        }

        pub fn publishapp(data: DataObject) -> DataArray {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("iwvgmq1835bb194ffo8", d).get_array("a")
        }

        pub fn save_control(lib: String, id: String, html: String, css: String, js: String, groups: String, desc: String, readers: DataArray, inline_data: DataObject, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("id", &id);
            d.put_string("html", &html);
            d.put_string("css", &css);
            d.put_string("js", &js);
            d.put_string("groups", &groups);
            d.put_string("desc", &desc);
            d.put_array("readers", readers);
            d.put_object("inline_data", inline_data);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("uwoygr19e2c6bab55r2af6", d).get_string("a")
        }

    }
    pub mod github {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn import(url: String) -> String {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            ::flowlang::rustcmd::RustCmd::call("nnjgwh189dcdca95fq7c", d).get_string("a")
        }

        pub fn list() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lovuhn189dc981ebch2f", d).get_object("a")
        }

        pub fn update(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("hioqsq19fe7789bcaj1", d).get_string("a")
        }

        pub fn remove(lib: String, delete_repository: bool) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_boolean("delete_repository", delete_repository);
            ::flowlang::rustcmd::RustCmd::call("lumrkn19fe778ea1bu3", d).get_string("a")
        }

    }
    pub mod libsettings {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn get_library_config(id: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("gxysqz19721b331c9r54", d).get_object("a")
        }

        pub fn save_library_config(data: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("wjhsqs19720f20d2ct8d", d).get_object("a")
        }

    }
    pub mod plugins {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn list_plugins() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("zvmhyt19763d3e070i43", d).get_object("a")
        }

        pub fn available() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qhqrkh1a1e0c79732x1", d).get_object("a")
        }

    }
    pub mod workbench {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod sceneeditor {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod floweditor {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod floweditor3d {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod editor {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod preview {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod shelf {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod card {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod jump {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod frame {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod toast {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod session {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowdoc {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowproject {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowprims {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowlayout {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod facets {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod code {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn list_commands(lib: String, ctl: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            ::flowlang::rustcmd::RustCmd::call("ypmryt19ec1558019m1c2c", d).get_array("a")
        }

        pub fn list_controls(lib: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("nhpgow19e9ddf15a2k6", d).get_array("a")
        }

        pub fn list_libraries() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mtjtsw19e9dd5bcefg1de5", d).get_array("a")
        }

        pub fn add_library(lib: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("kqzknr19ec8a3ea32offa", d).get_string("a")
        }

        pub fn upsert_command(lib: String, ctl: String, cmd: String, lang: String, return_type: String, params: DataArray, imports: String, code_body: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("lang", &lang);
            d.put_string("return_type", &return_type);
            d.put_array("params", params);
            d.put_string("imports", &imports);
            d.put_string("code_body", &code_body);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ovwolr19ec8c38800z1047", d).get_object("a")
        }

        pub fn patch_command_body(lib: String, ctl: String, cmd: String, old_snippet: String, new_snippet: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("old_snippet", &old_snippet);
            d.put_string("new_snippet", &new_snippet);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("slvzur19ed5ad5cc7k2c99", d).get_object("a")
        }

        pub fn read_command(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("krpzxz19ed5b4aed9v2cad", d).get_object("a")
        }

        pub fn delete_command(lib: String, ctl: String, cmd: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("xqjpyg19ed5c0337dy2cca", d).get_object("a")
        }

        pub fn search_commands(lib: String, ctl: String, query: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("query", &query);
            ::flowlang::rustcmd::RustCmd::call("shlglp19ed5d11bf9i2cf3", d).get_array("a")
        }

        pub fn invoke_command(lib: String, ctl: String, cmd: String, args: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            ::flowlang::rustcmd::RustCmd::call("hviwtu19ed5dc7dc5x2d10", d).get_object("a")
        }

        pub fn evaluate_rust(imports: String, code: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("imports", &imports);
            d.put_string("code", &code);
            ::flowlang::rustcmd::RustCmd::call("nwnguj19ee5977c28s1527", d).get_object("a")
        }

        pub fn read_control_facet(lib: String, ctl: String, facet: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("facet", &facet);
            ::flowlang::rustcmd::RustCmd::call("vwswvs19f95a61d29j3943", d).get_object("a")
        }

        pub fn patch_control_facet(lib: String, ctl: String, facet: String, old_snippet: String, new_snippet: String, base: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("facet", &facet);
            d.put_string("old_snippet", &old_snippet);
            d.put_string("new_snippet", &new_snippet);
            d.put_string("base", &base);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("uyonls19f95a61d2cp3945", d).get_object("a")
        }

        pub fn list_control_patches(lib: String, ctl: String, limit: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_int("limit", limit);
            ::flowlang::rustcmd::RustCmd::call("zkjqpy19f95a61d2eu3947", d).get_object("a")
        }

        pub fn set_library_meta(lib: String, desc: String, groups: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("desc", &desc);
            d.put_string("groups", &groups);
            ::flowlang::rustcmd::RustCmd::call("ouqqjw19f95a61d2fu3949", d).get_object("a")
        }

        pub fn set_control_meta(lib: String, ctl: String, desc: String, groups: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("desc", &desc);
            d.put_string("groups", &groups);
            ::flowlang::rustcmd::RustCmd::call("trogig19f95a61d30w394b", d).get_object("a")
        }

        pub fn set_command_meta(lib: String, ctl: String, cmd: String, desc: String, groups: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("desc", &desc);
            d.put_string("groups", &groups);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("hlsjpo19f95a61d32q394d", d).get_object("a")
        }

        pub fn list_assets(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("iltsxi19f96bdd724l566d", d).get_object("a")
        }

        pub fn write_asset(lib: String, name: String, content: String, tempfile: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("name", &name);
            d.put_string("content", &content);
            d.put_string("tempfile", &tempfile);
            ::flowlang::rustcmd::RustCmd::call("vxxmwl19f96bdd725r566f", d).get_object("a")
        }

        pub fn rename_asset(lib: String, from: String, to: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("from", &from);
            d.put_string("to", &to);
            ::flowlang::rustcmd::RustCmd::call("qosxxk19f96bdd725z5671", d).get_object("a")
        }

        pub fn delete_asset(lib: String, name: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("name", &name);
            ::flowlang::rustcmd::RustCmd::call("qvipjk19f96bdd726s5673", d).get_object("a")
        }

        pub fn read_flow_body(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("nprqom19f9925517fn789d", d).get_object("a")
        }

        pub fn write_flow_body(lib: String, ctl: String, cmd: String, body: DataObject, base: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("body", body);
            d.put_string("base", &base);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("vksvyz19f99255185j789f", d).get_object("a")
        }

        pub fn set_timer(lib: String, ctl: String, name: String, cmd: String, start: i64, startunit: String, interval: i64, intervalunit: String, repeat: bool, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("name", &name);
            d.put_string("cmd", &cmd);
            d.put_int("start", start);
            d.put_string("startunit", &startunit);
            d.put_int("interval", interval);
            d.put_string("intervalunit", &intervalunit);
            d.put_boolean("repeat", repeat);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("kxtnil19f99e8b05bj9cfd", d).get_object("a")
        }

        pub fn remove_timer(lib: String, ctl: String, name: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("name", &name);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ppjvhg19f99e8b05fv9cff", d).get_object("a")
        }

        pub fn set_event_handler(lib: String, ctl: String, name: String, bot: String, event: String, cmd: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("name", &name);
            d.put_string("bot", &bot);
            d.put_string("event", &event);
            d.put_string("cmd", &cmd);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("slwolg19f99e8b060l9d01", d).get_object("a")
        }

        pub fn remove_event_handler(lib: String, ctl: String, name: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("name", &name);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("lyqmyx19f99e8b061q9d03", d).get_object("a")
        }

        pub fn read_control_scene(lib: String, ctl: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            ::flowlang::rustcmd::RustCmd::call("vtynpg19fa345cd8eyb2ff", d).get_object("a")
        }

        pub fn write_control_scene(lib: String, ctl: String, scene: DataObject, base: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_object("scene", scene);
            d.put_string("base", &base);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ltwuws19fa345cd8erb301", d).get_object("a")
        }

        pub fn delete_library(lib: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("juhgqn19faf571a9az1", d).get_object("a")
        }

        pub fn delete_control(lib: String, ctl: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("tjhhxj19faf577471h1", d).get_object("a")
        }

        pub fn move_control(lib: String, ctl: String, to_lib: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("to_lib", &to_lib);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("pyjtgq19fb05aeb0cm1", d).get_object("a")
        }

        pub fn set_meta_identity(displayname: String, organization: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("displayname", &displayname);
            d.put_string("organization", &organization);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("pxilgw19fb08d4430k1", d).get_object("a")
        }

        pub fn get_meta_identity() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lgiozw19fb094fdfau1", d).get_object("a")
        }

        pub fn unpublish_app(lib: String, app: String, remove_runtime: bool, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("app", &app);
            d.put_boolean("remove_runtime", remove_runtime);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ijyuys19fb09ff451g1", d).get_object("a")
        }

        pub fn set_plugin(name: String, target_lib: String, target_ctl: String, plugin_lib: String, plugin_ctl: String, selector: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("target_lib", &target_lib);
            d.put_string("target_ctl", &target_ctl);
            d.put_string("plugin_lib", &plugin_lib);
            d.put_string("plugin_ctl", &plugin_ctl);
            d.put_string("selector", &selector);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("owxtlg19fb3b6cfd6v1", d).get_object("a")
        }

        pub fn remove_plugin(name: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("znpnwu19fb3b71711u3", d).get_object("a")
        }

        pub fn set_tags(lib: String, ctl: String, cmd: String, tags: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("tags", &tags);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("vsxqpy19fb84a1ba4m1", d).get_object("a")
        }

        pub fn set_groups(lib: String, ctl: String, cmd: String, groups: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("groups", &groups);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ywwgiq19fb84a4e57h3", d).get_object("a")
        }

        pub fn set_command_imports(lib: String, ctl: String, cmd: String, imports: String, label: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("imports", &imports);
            d.put_string("label", &label);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("opoush19fbdfbfefbn1", d).get_object("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ioyipx19feee23f1bq1", d).get_object("a")
        }

        pub fn create_control(lib: String, name: String, desc: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("name", &name);
            d.put_string("desc", &desc);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("isnhix1a108282fe6n3c", d).get_object("a")
        }

        pub fn find(kind: String, lib: String, ctl: String, cmd: String, name: String, id: String, source_kind: String, query: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("kind", &kind);
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_string("name", &name);
            d.put_string("id", &id);
            d.put_string("source_kind", &source_kind);
            d.put_string("query", &query);
            ::flowlang::rustcmd::RustCmd::call("zhwgvy1a10c906584k214", d).get_object("a")
        }

        pub fn trace_flow(lib: String, ctl: String, cmd: String, args: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("msuuqu1a165e00598r1161", d).get_object("a")
        }

        pub fn check_python(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("tgzgxv1a19e04dfe3g1", d).get_object("a")
        }

        pub fn check_js(lib: String, ctl: String, cmd: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            ::flowlang::rustcmd::RustCmd::call("uuowqh1a1a0efa6baj1", d).get_object("a")
        }

        pub fn patch_journal(op: String, lib: String, ctl: String, to_lib: String, entry: DataObject, limit: i64, dry_run: bool, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("op", &op);
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("to_lib", &to_lib);
            d.put_object("entry", entry);
            d.put_int("limit", limit);
            d.put_boolean("dry_run", dry_run);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("klvnjy1a1c17d9880h47", d).get_object("a")
        }

        pub fn convert_patch_journals(lib: String, ctl: String, limit: i64, dry_run: bool, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_int("limit", limit);
            d.put_boolean("dry_run", dry_run);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("wtturu1a1c1872c7av89", d).get_object("a")
        }

    }
    pub mod viewctx {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod git {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn gitrun(repo: String, verb: String, args: DataArray, mode: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("verb", &verb);
            d.put_array("args", args);
            d.put_string("mode", &mode);
            ::flowlang::rustcmd::RustCmd::call("nqypsj1a02428c568n8", d).get_object("a")
        }

        pub fn read(repo: String, verb: String, args: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("verb", &verb);
            d.put_array("args", args);
            ::flowlang::rustcmd::RustCmd::call("gnwoym1a02428f099ra", d).get_object("a")
        }

        pub fn write(repo: String, verb: String, args: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("verb", &verb);
            d.put_array("args", args);
            ::flowlang::rustcmd::RustCmd::call("qxjlkg1a024290af0wc", d).get_object("a")
        }

        pub fn remote_op(repo: String, verb: String, args: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("verb", &verb);
            d.put_array("args", args);
            ::flowlang::rustcmd::RustCmd::call("kjjhrz1a0242924e2ke", d).get_object("a")
        }

        pub fn set_repo(name: String, path: String, origin: String, role: String, autocommit: bool, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("path", &path);
            d.put_string("origin", &origin);
            d.put_string("role", &role);
            d.put_boolean("autocommit", autocommit);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ztnxkn1a0242976cdh10", d).get_object("a")
        }

        pub fn remove_repo(name: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ohzpil1a02429afb3x12", d).get_object("a")
        }

        pub fn repos() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qnmlxy1a02429d988k14", d).get_object("a")
        }

        pub fn autocommit_sweep() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xlqhrg1a02521633dv7", d).get_object("a")
        }

        pub fn merge_to_master(repo: String, branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            ::flowlang::rustcmd::RustCmd::call("rwuprt1a05cfd1d26o118", d).get_object("a")
        }

        pub fn abandon_branch(repo: String, branch: String, discard: bool, delete_remote: bool, next_branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            d.put_boolean("discard", discard);
            d.put_boolean("delete_remote", delete_remote);
            d.put_string("next_branch", &next_branch);
            ::flowlang::rustcmd::RustCmd::call("hgoiwu1a05cfe25f6g11c", d).get_object("a")
        }

        pub fn set_autocommit(name: String, autocommit: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_boolean("autocommit", autocommit);
            ::flowlang::rustcmd::RustCmd::call("hzykqu1a05d00c1a3r124", d).get_object("a")
        }

        pub fn store_status(repo: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            ::flowlang::rustcmd::RustCmd::call("olzqvh1a05d34239fp1", d).get_object("a")
        }

        pub fn commit_unit(repo: String, lib: String, ctl: String, message: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("message", &message);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("rgkipv1a05d34ad79m3", d).get_object("a")
        }

        pub fn repo_state(repo: String, fetch: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_boolean("fetch", fetch);
            ::flowlang::rustcmd::RustCmd::call("uptjzh1a0733cce74r7", d).get_object("a")
        }

        pub fn start_branch(repo: String, branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            ::flowlang::rustcmd::RustCmd::call("ymlwwx1a0733d3513t9", d).get_object("a")
        }

        pub fn update_from_master(repo: String, branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            ::flowlang::rustcmd::RustCmd::call("wrwzmq1a0733d8548hb", d).get_object("a")
        }

        pub fn carry_branch(repo: String, branch: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("branch", &branch);
            ::flowlang::rustcmd::RustCmd::call("ljkngp1a0740a1c47j1", d).get_object("a")
        }

        pub fn untrack_generated(repo: String, message: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("message", &message);
            ::flowlang::rustcmd::RustCmd::call("slhoyo1a0740a96d8s3", d).get_object("a")
<<<<<<< HEAD
        }

        pub fn commit_paths(repo: String, paths: DataArray, message: String, author: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_array("paths", paths);
            d.put_string("message", &message);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("syixmu1a1c65a566fh1", d).get_object("a")
        }

        pub fn after_update(repo: String, old_head: String, new_head: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("old_head", &old_head);
            d.put_string("new_head", &new_head);
            ::flowlang::rustcmd::RustCmd::call("gjymhm1a1fa195533h4", d).get_object("a")
        }

        pub fn overlay(op: String, repo: String, lib: String, entry: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("op", &op);
            d.put_string("repo", &repo);
            d.put_string("lib", &lib);
            d.put_object("entry", entry);
            ::flowlang::rustcmd::RustCmd::call("ktslky1a1fba9bd72u1", d).get_object("a")
        }

    }
    pub mod flownode {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowspike {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowview3d {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowedit3d {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowtoken {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowstep {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn step(state: DataObject, pick: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("state", state);
            d.put_object("pick", pick);
            ::flowlang::rustcmd::RustCmd::call("kwjhgp1a16a026788s1c8", d).get_object("a")
        }

        pub fn run(body: DataObject, args: DataObject, policy: String, budget: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("body", body);
            d.put_object("args", args);
            d.put_string("policy", &policy);
            d.put_int("budget", budget);
            ::flowlang::rustcmd::RustCmd::call("qktspz1a16a0b52e9u214", d).get_object("a")
        }

        pub fn validate(body: DataObject, args: DataObject, events: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("body", body);
            d.put_object("args", args);
            d.put_array("events", events);
            ::flowlang::rustcmd::RustCmd::call("phmyms1a16a0b6cbfw216", d).get_object("a")
        }

        pub fn parity(lib: String, ctl: String, cmd: String, args: DataObject, presets: DataObject, policy: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            d.put_object("presets", presets);
            d.put_string("policy", &policy);
            ::flowlang::rustcmd::RustCmd::call("uzuhpw1a16a0b877fz218", d).get_object("a")
        }

        pub fn drive(state: DataObject, mode: String, pick: DataObject, target: DataObject, budget: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("state", state);
            d.put_string("mode", &mode);
            d.put_object("pick", pick);
            d.put_object("target", target);
            d.put_int("budget", budget);
            ::flowlang::rustcmd::RustCmd::call("iijpnu1a16a2cc451mc1", d).get_object("a")
        }

        pub fn debug_reap() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xuyiro1a16a466259h99", d).get_object("a")
        }

        pub fn debug_stop(session: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            ::flowlang::rustcmd::RustCmd::call("lojxro1a16a467d30i9b", d).get_object("a")
        }

        pub fn debug_set_breakpoints(session: String, list: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            d.put_array("list", list);
            ::flowlang::rustcmd::RustCmd::call("lyxgmp1a16a4698d4x9d", d).get_object("a")
        }

        pub fn debug_step(session: String, mode: String, pick: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            d.put_string("mode", &mode);
            d.put_object("pick", pick);
            ::flowlang::rustcmd::RustCmd::call("wojtzq1a16a46b4bcy9f", d).get_object("a")
        }

        pub fn debug_state(session: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            ::flowlang::rustcmd::RustCmd::call("tgoxzr1a16a46d1d9ja2", d).get_object("a")
        }

        pub fn debug_start(lib: String, ctl: String, cmd: String, body: DataObject, args: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("body", body);
            d.put_object("args", args);
            ::flowlang::rustcmd::RustCmd::call("nmmhrq1a16a46ef33ra4", d).get_object("a")
        }

        pub fn run_flow(lib: String, ctl: String, cmd: String, args: DataObject, events: i64, budget: i64, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            d.put_int("events", events);
            d.put_int("budget", budget);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("zixhvt1a1921dffe4of5", d).get_object("a")
        }

    }
    pub mod flowdebug {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod search {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn index(lib: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("liktqq1a1d0627555v2", d).get_object("a")
        }

        pub fn query(lib: String, ctl: String, kinds: String, query: String, limit: i64, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("kinds", &kinds);
            d.put_string("query", &query);
            d.put_int("limit", limit);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("rmyhtz1a1d062caa1m4", d).get_object("a")
        }

        pub fn status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xxnqrs1a1d063005aq6", d).get_object("a")
        }

    }
}

pub mod fillmore {
    pub mod fillmore {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn authorize_store_download(pub_key: String, store_id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("pub_key", &pub_key);
            d.put_string("store_id", &store_id);
            ::flowlang::rustcmd::RustCmd::call("kuirmy19605c4c036j12f", d).get_string("a")
        }

        pub fn authorize_store_upload(pub_key: String) -> String {
            let mut d = DataObject::new();
            d.put_string("pub_key", &pub_key);
            ::flowlang::rustcmd::RustCmd::call("rjkuxu19605afb230hf0", d).get_string("a")
        }

        pub fn check_if_paused() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("uomxyj1946cb84b28l62", d).get_object("a")
        }

        pub fn check_queue(tasks: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_array("tasks", tasks);
            ::flowlang::rustcmd::RustCmd::call("jrptzg194ed145660h40", d).get_object("a")
        }

        pub fn do_synchronous(job: DataObject, parentlog: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            d.put_array("parentlog", parentlog);
            ::flowlang::rustcmd::RustCmd::call("wjogzs19534d621eeu17", d).get_object("a")
        }

        pub fn gudrun_upload(jobid: String, file: String, fname: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_string("file", &file);
            d.put_string("fname", &fname);
            ::flowlang::rustcmd::RustCmd::call("gknspy18d9a4e9409s92", d).get_boolean("a")
        }

        pub fn info() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hzgqwg1959c309237k5a5", d).get_object("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lpptju18d95581943ue3", d).get_object("a")
        }

        pub fn launch_ec2(data: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("osvnjp18d955a9a3byec", d).get_object("a")
        }

        pub fn launch_runpod(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("mgrjvr1962ac3bbdepe2", d).get_object("a")
        }

        pub fn oneshot_progress(data: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("snvmoi18d956b077at113", d).get_object("a")
        }

        pub fn oneshot_upload(jobid: String, filename: String, uuid: String, streamid: i64) -> bool {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_string("filename", &filename);
            d.put_string("uuid", &uuid);
            d.put_int("streamid", streamid);
            ::flowlang::rustcmd::RustCmd::call("jxsmjg18d956ce475g11a", d).get_boolean("a")
        }

        pub fn pause(pause: bool, allowone: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_boolean("pause", pause);
            d.put_boolean("allowone", allowone);
            ::flowlang::rustcmd::RustCmd::call("vupxsh1946c67ba79o5b4", d).get_object("a")
        }

        pub fn prepare_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("mnonjk1918ed34947i600", d).get_object("a")
        }

        pub fn raw() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("woxywl196365f8af1n5f1", d).get_object("a")
        }

        pub fn rip() -> i64 {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("holvlp19119c26565le", d).get_int("a")
        }

        pub fn prune() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tyvpty19cee8b425aq208", d).get_string("a")
        }

    }
    pub mod queue {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn add_job(job: DataObject) -> bool {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("wlxlps194ebe4accaje8", d).get_boolean("a")
        }

        pub fn get_next(tasks: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_array("tasks", tasks);
            ::flowlang::rustcmd::RustCmd::call("jpwmmy194ec4eede0h1d6", d).get_object("a")
        }

        pub fn get_queue(name: String, _do_not_use_: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("_do_not_use_", &_do_not_use_);
            ::flowlang::rustcmd::RustCmd::call("vyonpg194ebccb895pb0", d).get_array("a")
        }

        pub fn synchronous_job(job: DataObject, parentlog: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            d.put_array("parentlog", parentlog);
            ::flowlang::rustcmd::RustCmd::call("ownzur1953468c7b6w915", d).get_object("a")
        }

    }
    pub mod jobs {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn launch_worker(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("hzxlqh195a008419bk1c", d).get_object("a")
        }

        pub fn merge_loras(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("mxotri19773b680ddh2d", d).get_object("a")
        }

        pub fn video_to_lora(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("iwgkgz1958b602464w1c4", d).get_object("a")
        }

        pub fn oneshot(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("hpovqp19c92292802o2da", d).get_object("a")
        }

        pub fn lora_to_mhm(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("tnppoo1a0a9d501f7j1", d).get_object("a")
        }

    }
}

pub mod genmore {
    pub mod common {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn add_info_to_png(png: String, info: DataObject) -> bool {
            let mut d = DataObject::new();
            d.put_string("png", &png);
            d.put_object("info", info);
            ::flowlang::rustcmd::RustCmd::call("lnulwp195e86d5a90q59", d).get_boolean("a")
        }

        pub fn build_archive(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("hiiqxs195de3ab57bu3b1", d).get_object("a")
        }

        pub fn default_bad_tags() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("njnlyo195dd7075f9j1e5", d).get_array("a")
        }

        pub fn download_checkpoint(checkpoint: String) -> String {
            let mut d = DataObject::new();
            d.put_string("checkpoint", &checkpoint);
            ::flowlang::rustcmd::RustCmd::call("tkviqz195e2ccd7f3u2f6", d).get_string("a")
        }

        pub fn download_lora(lora_id: String, store_id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lora_id", &lora_id);
            d.put_string("store_id", &store_id);
            ::flowlang::rustcmd::RustCmd::call("jlsuui195dd6e3574w1dd", d).get_string("a")
        }

        pub fn install_realesrgan() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("oozvmq195dd9d0bd5r253", d).get_object("a")
        }

        pub fn parse_tags(tags: DataObject, bad_tags: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("tags", tags);
            d.put_array("bad_tags", bad_tags);
            ::flowlang::rustcmd::RustCmd::call("uqiwlg1977adc5af8w2f2", d).get_object("a")
        }

        pub fn pg_bad_tags() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("wgjxlq195dd715c21w1ea", d).get_array("a")
        }

        pub fn quantize(safetensors_path: String, gguf_path: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("safetensors_path", &safetensors_path);
            d.put_string("gguf_path", &gguf_path);
            ::flowlang::rustcmd::RustCmd::call("sysplj197abd7bcddtd7", d).get_boolean("a")
        }

        pub fn read_lora_tags(lora: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lora", &lora);
            ::flowlang::rustcmd::RustCmd::call("gpqkol195dd73f84ar1f2", d).get_object("a")
        }

        pub fn sha256sum(path: String) -> String {
            let mut d = DataObject::new();
            d.put_string("path", &path);
            ::flowlang::rustcmd::RustCmd::call("ujkqht195e871daa8x69", d).get_string("a")
        }

        pub fn tags_to_prompt(o: DataObject, trigger: String, gender: String, num_tags: i64, random: bool) -> String {
            let mut d = DataObject::new();
            d.put_object("o", o);
            d.put_string("trigger", &trigger);
            d.put_string("gender", &gender);
            d.put_int("num_tags", num_tags);
            d.put_boolean("random", random);
            ::flowlang::rustcmd::RustCmd::call("kulxum1977ad9c4f7x2e9", d).get_string("a")
        }

        pub fn upscale(image: String, width: i64, height: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("image", &image);
            d.put_int("width", width);
            d.put_int("height", height);
            ::flowlang::rustcmd::RustCmd::call("okozkm195dec8d39dv126", d).get_object("a")
        }

        pub fn upscale_dir(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("jnzupn195e863fb5ct41", d).get_object("a")
        }

        pub fn upscaler_compact() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("nqwwgn195dee500b7i166", d).get_object("a")
        }

        pub fn upscaler_esrgan() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("jlhnyj195dee5dbebt16b", d).get_object("a")
        }

        pub fn upscaler_realesrgan() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("gnpvqs195dee6cd9cr170", d).get_object("a")
        }

        pub fn write_lora_tags(lora_path: String, tags: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lora_path", &lora_path);
            d.put_object("tags", tags);
            ::flowlang::rustcmd::RustCmd::call("ouywjj19774a75f04o244", d).get_object("a")
        }

        pub fn write_png_info(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("lymkiy195e8702242l62", d).get_object("a")
        }

        pub fn get_gpu_name() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("jmlmik19d10c92bffx5c", d).get_string("a")
        }

        pub fn install_spandrel() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tivuqo19e5b8fa5f8pa21", d).get_object("a")
        }

        pub fn upscaler_spandrel(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("voziuk19e5baffa2axc0c", d).get_object("a")
        }

        pub fn upscale_dir_spandrel(dir: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("dir", &dir);
            ::flowlang::rustcmd::RustCmd::call("lwygwn19ee71bec69q585", d).get_object("a")
        }

    }
    pub mod ernie {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qnugzn19db260b817p326", d).get_object("a")
        }

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("rukzss19db2639df5p330", d).get_object("a")
        }

    }
    pub mod flux {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ygsjvv195e2812487s241", d).get_object("a")
        }

        pub fn generate_batch(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("livqzr197b6b9dc9dp36", d).get_object("a")
        }

        pub fn generate_clip(jobid: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            ::flowlang::rustcmd::RustCmd::call("glmuxt197b70cfdd1j8d", d).get_boolean("a")
        }

        pub fn generate_flash_attn() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vlyvrp197b74f413do17", d).get_object("a")
        }

        pub fn generate_latents(jobid: String, quantized: bool, width: i64, height: i64, cfg: f64, steps: i64, seed: i64) -> bool {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_boolean("quantized", quantized);
            d.put_int("width", width);
            d.put_int("height", height);
            d.put_float("cfg", cfg);
            d.put_int("steps", steps);
            d.put_int("seed", seed);
            ::flowlang::rustcmd::RustCmd::call("juivvy197b750cd13g1d", d).get_boolean("a")
        }

        pub fn generate_quantized(job: DataObject) -> bool {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("yxqojp197abb3e1d7u86", d).get_boolean("a")
        }

        pub fn generate_t5(jobid: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            ::flowlang::rustcmd::RustCmd::call("zmghum197b6cf94b5g69", d).get_boolean("a")
        }

        pub fn get_basemodel() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tqqjlj197b6e3cdc5k2e", d).get_string("a")
        }

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pwsmkz195e27758fbx228", d).get_object("a")
        }

        pub fn install_klein() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pvkzpn19cecd3b81cx4b5", d).get_object("a")
        }

        pub fn merge(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("xwvpqz1977eafebbfz6c", d).get_object("a")
        }

        pub fn merge_to_basemodel(jobid: String, lora_ids: DataArray, lora_scales: DataArray) -> String {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_array("lora_ids", lora_ids);
            d.put_array("lora_scales", lora_scales);
            ::flowlang::rustcmd::RustCmd::call("jnjzhu197b6089976i57", d).get_string("a")
        }

        pub fn quantize_basemodel(jobid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            ::flowlang::rustcmd::RustCmd::call("pwvury197b69aabf4t23", d).get_string("a")
        }

        pub fn render_latents(jobid: String, width: i64, height: i64, cfg: f64, steps: i64, seed: i64) -> bool {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_int("width", width);
            d.put_int("height", height);
            d.put_float("cfg", cfg);
            d.put_int("steps", steps);
            d.put_int("seed", seed);
            ::flowlang::rustcmd::RustCmd::call("jjukjl197b8888847j31", d).get_boolean("a")
        }

        pub fn generate_klein(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("otswkt19cece2768dg5af", d).get_object("a")
        }

    }
    pub mod genmore {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn combine_loras(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("joygtt19773c188b7p48", d).get_object("a")
        }

        pub fn dataset_to_nsfw_src_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("rxoqtg19b7f6e5c4bx91", d).get_object("a")
        }

        pub fn generate_images(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("mnuilr195d92c2c1cj13e", d).get_object("a")
        }

        pub fn generate_prompts(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("lmzjnt195dd670012i1c3", d).get_object("a")
        }

        pub fn lora_to_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ropgmg1977994100an13", d).get_object("a")
        }

        pub fn install_promptgen() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("umslgn19d348bd3d5t5bd", d).get_object("a")
        }

        pub fn make_dataset_nsfw(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("nsoyyz19fc1f77b52y83d", d).get_object("a")
        }

        pub fn install_image_edit() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("shosru19fc2e3d9ffm44", d).get_object("a")
        }

    }
    pub mod hunyuan {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mjkjlr195dd976eedh244", d).get_object("a")
        }

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("igullg195dda41a7fp266", d).get_object("a")
        }

    }
    pub mod ideogram4 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tlhijo19f05e2874dy1024", d).get_object("a")
        }

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("nxihwv19f089c88a7n1643", d).get_object("a")
        }

    }
    pub mod llm {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn generate_text(prompt: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("prompt", &prompt);
            ::flowlang::rustcmd::RustCmd::call("pykyim195dd6a8e73j1ce", d).get_object("a")
        }

        pub fn generate_text_sync(prompt: String) -> String {
            let mut d = DataObject::new();
            d.put_string("prompt", &prompt);
            ::flowlang::rustcmd::RustCmd::call("gwmgln195dd6b9374i1d3", d).get_string("a")
        }

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ozltqq195da1dfa4bib7", d).get_object("a")
        }

        pub fn load() -> bool {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("trprzy195da6f9a5bq16c", d).get_boolean("a")
        }

        pub fn unload() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vnhiqy195da736d32h178", d).get_object("a")
        }

    }
    pub mod ltx2 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("jxihkq19c42d8e231q64b", d).get_object("a")
        }

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ztogpx19c43760b11v8a", d).get_object("a")
        }

    }
    pub mod qweni {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("txrnir1996447dfd7u98", d).get_object("a")
        }

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("snzztu199644d193eiaa", d).get_object("a")
        }

    }
    pub mod sdxl {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("twrkom195e2c888ffs2e5", d).get_object("a")
        }

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("gjtgxy195e28e7ce2x262", d).get_object("a")
        }

        pub fn merge(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("iunplh1977402fc0avda", d).get_object("a")
        }

    }
    pub mod wan {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("giwspj1964973187fh95", d).get_object("a")
        }

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("myonlo1964974aaebp9b", d).get_object("a")
        }

    }
    pub mod wan22 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("joulym198f10cb858hcb1", d).get_object("a")
        }

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("gjpurw198f10e2549gcc9", d).get_object("a")
        }

    }
    pub mod zimg {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("xxjsor19af5170586v2f8", d).get_object("a")
        }

        pub fn image_replace(src_dir: String, dest_dir: String, work_dir: String, subject: String, to_replace: String, replace_with: String, color_source: String, log: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("src_dir", &src_dir);
            d.put_string("dest_dir", &dest_dir);
            d.put_string("work_dir", &work_dir);
            d.put_string("subject", &subject);
            d.put_string("to_replace", &to_replace);
            d.put_string("replace_with", &replace_with);
            d.put_string("color_source", &color_source);
            d.put_array("log", log);
            ::flowlang::rustcmd::RustCmd::call("pxjmim19b7ed5f296sc8", d).get_object("a")
        }

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("psqmui19af5149445z2f0", d).get_object("a")
        }

        pub fn install_image_replace() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lntrho19b7e700c19j739", d).get_object("a")
        }

        pub fn face_swap(src_dir: String, dest_dir: String, work_dir: String, target_person: String, lora_path: String, trigger_word: String, log: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("src_dir", &src_dir);
            d.put_string("dest_dir", &dest_dir);
            d.put_string("work_dir", &work_dir);
            d.put_string("target_person", &target_person);
            d.put_string("lora_path", &lora_path);
            d.put_string("trigger_word", &trigger_word);
            d.put_array("log", log);
            ::flowlang::rustcmd::RustCmd::call("zzpwiz19d0203bc2ai778", d).get_object("a")
        }

    }
    pub mod krea2 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tqztjs19f4c1a6b19he4", d).get_object("a")
        }

        pub fn generate(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("onhisw19f4c21d2d9rf8", d).get_object("a")
        }

    }
}

pub mod grabmore {
    pub mod grabmore {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn crop_raw(workdir: String, threshold: f64, num_threads: i64, ref_img: Data) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("workdir", &workdir);
            d.put_float("threshold", threshold);
            d.put_int("num_threads", num_threads);
            d.set_property("ref_img", ref_img);
            ::flowlang::rustcmd::RustCmd::call("kwvvkg1919ea53d88p7ef", d).get_object("a")
        }

        pub fn download_from_store(dir: String, upload_ids: DataArray) -> String {
            let mut d = DataObject::new();
            d.put_string("dir", &dir);
            d.put_array("upload_ids", upload_ids);
            ::flowlang::rustcmd::RustCmd::call("yvitxp194fb1c0bdaq124", d).get_string("a")
        }

        pub fn download_video(url: String, dir: String, max_downloads: i64, upload_ids: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            d.put_string("dir", &dir);
            d.put_int("max_downloads", max_downloads);
            d.put_array("upload_ids", upload_ids);
            ::flowlang::rustcmd::RustCmd::call("jjwngv1916c2a405eu329", d).get_object("a")
        }

        pub fn extract_raw(workdir: String, fps: f64, num_threads: i64, clean: bool, target_count: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("workdir", &workdir);
            d.put_float("fps", fps);
            d.put_int("num_threads", num_threads);
            d.put_boolean("clean", clean);
            d.put_int("target_count", target_count);
            ::flowlang::rustcmd::RustCmd::call("pmkpqj1916c3970acy351", d).get_object("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qxquzu1934fd1e5b3i6ec", d).get_object("a")
        }

        pub fn instagram_to_dataset(channel: String, count: i64, crop: bool, tag: bool, trigger: String) -> String {
            let mut d = DataObject::new();
            d.put_string("channel", &channel);
            d.put_int("count", count);
            d.put_boolean("crop", crop);
            d.put_boolean("tag", tag);
            d.put_string("trigger", &trigger);
            ::flowlang::rustcmd::RustCmd::call("niwztk193b77c7e32r38", d).get_string("a")
        }

        pub fn media_info(filename: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("filename", &filename);
            ::flowlang::rustcmd::RustCmd::call("gkpvjo1916c30a7c7w33a", d).get_object("a")
        }

        pub fn python_require(requirements: DataArray) -> String {
            let mut d = DataObject::new();
            d.put_array("requirements", requirements);
            ::flowlang::rustcmd::RustCmd::call("xlvjwl193b2f2499bx9fb", d).get_string("a")
        }

        pub fn url_to_dataset(url: String, trigger: String, crop: bool, tag: bool, upload_ids: DataArray) -> String {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            d.put_string("trigger", &trigger);
            d.put_boolean("crop", crop);
            d.put_boolean("tag", tag);
            d.put_array("upload_ids", upload_ids);
            ::flowlang::rustcmd::RustCmd::call("jqmozw1916c23d998t318", d).get_string("a")
        }

        pub fn oneshot_data(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("yzvsvm19c99cc298aj4c", d).get_object("a")
        }

    }
    pub mod imageproc {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn crop_and_sort() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xkygrg1919eadb21et806", d).get_object("a")
        }

        pub fn prepare_dataset(workdir: String, num_steps: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("workdir", &workdir);
            d.put_int("num_steps", num_steps);
            ::flowlang::rustcmd::RustCmd::call("pkshih1921b8e6ea5u62", d).get_object("a")
        }

    }
    pub mod selenium {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mmxmln193b2ee8a7at9ef", d).get_string("a")
        }

    }
    pub mod tag {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install_tag() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("kothns19c246ba45fi51", d).get_object("a")
        }

        pub fn tag(dir: String, trigger: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("dir", &dir);
            d.put_string("trigger", &trigger);
            ::flowlang::rustcmd::RustCmd::call("pmuuwj1924389c1f6g4f88", d).get_object("a")
        }

        pub fn load_dataset_tags(dir: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("dir", &dir);
            ::flowlang::rustcmd::RustCmd::call("mymphw19c24be520ar71", d).get_object("a")
        }

    }
    pub mod tasks {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn build_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("lmrioy1952fddfe3dye2", d).get_object("a")
        }

        pub fn build_src_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ijylrt1952f253939zce", d).get_object("a")
        }

        pub fn clean(job: DataObject) -> bool {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("plkurx198ab2d56dbo1141", d).get_boolean("a")
        }

        pub fn crop(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("yuhtgw1952fa90053p67", d).get_object("a")
        }

        pub fn download(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("kxjzyk19500d55ccen96", d).get_object("a")
        }

        pub fn download_from_instagram(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ryigwv1955827d2b5y2e3", d).get_object("a")
        }

        pub fn download_from_instagram_with_selenium(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("nroqmg19591a2b69ei46a", d).get_object("a")
        }

        pub fn download_from_store(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("lwpgjy194fb20dda9k131", d).get_object("a")
        }

        pub fn download_from_url(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("onlrgl194fcc2fff0o76", d).get_object("a")
        }

        pub fn extract(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("xiinkx19500df5262z16", d).get_object("a")
        }

        pub fn instagram_to_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("huvoiz19558529026i344", d).get_object("a")
        }

        pub fn instagram_to_dataset_with_selenium(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("hrznhz19591b1114eo48c", d).get_object("a")
        }

        pub fn instagram_to_src_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ygxlwt1959a712925y1b9", d).get_object("a")
        }

        pub fn instagram_to_src_dataset_with_selenium(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("yyshtv19595216576oc62", d).get_object("a")
        }

        pub fn media_to_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("vwnkjt1952f69afd9s171", d).get_object("a")
        }

        pub fn media_to_src_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("gutrst1952fa7476dg61", d).get_object("a")
        }

        pub fn src_dataset_to_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("lnnulg195ab5f4f36h97", d).get_object("a")
        }

        pub fn tag(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("xiujot1952fc1db3ewa1", d).get_object("a")
        }

    }
    pub mod videoproc {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn extract_all_frames(video_files: DataArray, frames_root: String, fps: f64) -> bool {
            let mut d = DataObject::new();
            d.put_array("video_files", video_files);
            d.put_string("frames_root", &frames_root);
            d.put_float("fps", fps);
            ::flowlang::rustcmd::RustCmd::call("lnvzjg19c00a3930aq33", d).get_boolean("a")
        }

        pub fn extract_raw_frames(video_files: DataArray, frames_dir: String, output_dir: String, fps: f64, target_image_count: i64) -> String {
            let mut d = DataObject::new();
            d.put_array("video_files", video_files);
            d.put_string("frames_dir", &frames_dir);
            d.put_string("output_dir", &output_dir);
            d.put_float("fps", fps);
            d.put_int("target_image_count", target_image_count);
            ::flowlang::rustcmd::RustCmd::call("ntxpvr19c203276a4r4a", d).get_string("a")
        }

        pub fn extract_segments(video_files: DataArray, ref_img_path: String, output_dir: String, frames_dir: String, fps: f64, max_total_duration: f64, max_clip: f64, is_strict: bool) -> DataArray {
            let mut d = DataObject::new();
            d.put_array("video_files", video_files);
            d.put_string("ref_img_path", &ref_img_path);
            d.put_string("output_dir", &output_dir);
            d.put_string("frames_dir", &frames_dir);
            d.put_float("fps", fps);
            d.put_float("max_total_duration", max_total_duration);
            d.put_float("max_clip", max_clip);
            d.put_boolean("is_strict", is_strict);
            ::flowlang::rustcmd::RustCmd::call("xnpmwh19be5b15c38r22f", d).get_array("a")
        }

        pub fn generate_auto_reference(frames_dir: String, root: String, input_ref: Data) -> String {
            let mut d = DataObject::new();
            d.put_string("frames_dir", &frames_dir);
            d.put_string("root", &root);
            d.set_property("input_ref", input_ref);
            ::flowlang::rustcmd::RustCmd::call("tzrljv19c0080c958m62", d).get_string("a")
        }

        pub fn prepare_source_video(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("purvvp19bffe75b63n19e1", d).get_object("a")
        }

    }
}

pub mod gudrun {
    pub mod active {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod admin {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn list_jobs(include_done: bool) -> DataArray {
            let mut d = DataObject::new();
            d.put_boolean("include_done", include_done);
            ::flowlang::rustcmd::RustCmd::call("ttprrx19290fbecean997", d).get_array("a")
        }

        pub fn make_job_done(jobid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            ::flowlang::rustcmd::RustCmd::call("hguwll1929704f401y2fe", d).get_string("a")
        }

        pub fn read_last_3_days_job_data() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hmxujm1973121cc01p1cc", d).get_array("a")
        }

        pub fn refund_job(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("pwmwwy19297bf3f59w19b", d).get_string("a")
        }

        pub fn resubmit(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("tkkwol194dc3ad91cq673", d).get_object("a")
        }

        pub fn set_job_error(jobid: String, errorcode: String) -> String {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_string("errorcode", &errorcode);
            ::flowlang::rustcmd::RustCmd::call("gisowm19297acb02bm16f", d).get_string("a")
        }

        pub fn update_job(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ijgrkv198c7bfeb1fsa21", d).get_object("a")
        }

    }
    pub mod advanced {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod blank {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod blog {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod contact {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn dm(msg: DataObject, nn_sessionid: String) -> String {
=======
        }

        pub fn commit_paths(repo: String, paths: DataArray, message: String, author: String, nn_sessionid: String) -> DataObject {
>>>>>>> origin/master
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_array("paths", paths);
            d.put_string("message", &message);
            d.put_string("author", &author);
            d.put_string("nn_sessionid", &nn_sessionid);
<<<<<<< HEAD
            ::flowlang::rustcmd::RustCmd::call("oxjvuw193dc1a28bbl56d", d).get_string("a")
=======
            ::flowlang::rustcmd::RustCmd::call("syixmu1a1c65a566fh1", d).get_object("a")
        }

        pub fn after_update(repo: String, old_head: String, new_head: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("repo", &repo);
            d.put_string("old_head", &old_head);
            d.put_string("new_head", &new_head);
            ::flowlang::rustcmd::RustCmd::call("gjymhm1a1fa195533h4", d).get_object("a")
        }

        pub fn overlay(op: String, repo: String, lib: String, entry: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("op", &op);
            d.put_string("repo", &repo);
            d.put_string("lib", &lib);
            d.put_object("entry", entry);
            ::flowlang::rustcmd::RustCmd::call("ktslky1a1fba9bd72u1", d).get_object("a")
>>>>>>> origin/master
        }

    }
    pub mod flownode {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowspike {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowview3d {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowedit3d {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowtoken {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod flowstep {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn step(state: DataObject, pick: DataObject) -> DataObject {
            let mut d = DataObject::new();
<<<<<<< HEAD
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("sxvmtw19dd52c5a04y5e", d).get_string("a")
=======
            d.put_object("state", state);
            d.put_object("pick", pick);
            ::flowlang::rustcmd::RustCmd::call("kwjhgp1a16a026788s1c8", d).get_object("a")
>>>>>>> origin/master
        }

        pub fn run(body: DataObject, args: DataObject, policy: String, budget: i64) -> DataObject {
            let mut d = DataObject::new();
<<<<<<< HEAD
            d.put_string("uid", &uid);
            ::flowlang::rustcmd::RustCmd::call("lyuvlh1950bcd58b0sf7", d).get_boolean("a")
=======
            d.put_object("body", body);
            d.put_object("args", args);
            d.put_string("policy", &policy);
            d.put_int("budget", budget);
            ::flowlang::rustcmd::RustCmd::call("qktspz1a16a0b52e9u214", d).get_object("a")
>>>>>>> origin/master
        }

        pub fn validate(body: DataObject, args: DataObject, events: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("body", body);
            d.put_object("args", args);
            d.put_array("events", events);
            ::flowlang::rustcmd::RustCmd::call("phmyms1a16a0b6cbfw216", d).get_object("a")
        }

        pub fn parity(lib: String, ctl: String, cmd: String, args: DataObject, presets: DataObject, policy: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            d.put_object("presets", presets);
            d.put_string("policy", &policy);
            ::flowlang::rustcmd::RustCmd::call("uzuhpw1a16a0b877fz218", d).get_object("a")
        }

        pub fn drive(state: DataObject, mode: String, pick: DataObject, target: DataObject, budget: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("state", state);
            d.put_string("mode", &mode);
            d.put_object("pick", pick);
            d.put_object("target", target);
            d.put_int("budget", budget);
            ::flowlang::rustcmd::RustCmd::call("iijpnu1a16a2cc451mc1", d).get_object("a")
        }

        pub fn debug_reap() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xuyiro1a16a466259h99", d).get_object("a")
        }

        pub fn debug_stop(session: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            ::flowlang::rustcmd::RustCmd::call("lojxro1a16a467d30i9b", d).get_object("a")
        }

        pub fn debug_set_breakpoints(session: String, list: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            d.put_array("list", list);
            ::flowlang::rustcmd::RustCmd::call("lyxgmp1a16a4698d4x9d", d).get_object("a")
        }

        pub fn debug_step(session: String, mode: String, pick: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            d.put_string("mode", &mode);
            d.put_object("pick", pick);
            ::flowlang::rustcmd::RustCmd::call("wojtzq1a16a46b4bcy9f", d).get_object("a")
        }

        pub fn debug_state(session: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("session", &session);
            ::flowlang::rustcmd::RustCmd::call("tgoxzr1a16a46d1d9ja2", d).get_object("a")
        }

        pub fn debug_start(lib: String, ctl: String, cmd: String, body: DataObject, args: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("body", body);
            d.put_object("args", args);
            ::flowlang::rustcmd::RustCmd::call("nmmhrq1a16a46ef33ra4", d).get_object("a")
        }

        pub fn run_flow(lib: String, ctl: String, cmd: String, args: DataObject, events: i64, budget: i64, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("cmd", &cmd);
            d.put_object("args", args);
            d.put_int("events", events);
            d.put_int("budget", budget);
            d.put_string("nn_sessionid", &nn_sessionid);
<<<<<<< HEAD
            ::flowlang::rustcmd::RustCmd::call("uwswok1934b73fd5bxbe", d).get_string("a")
        }

        pub fn upload_chunk(upload_id: String, chunk_index: i64, chunk_data: String) -> String {
            let mut d = DataObject::new();
            d.put_string("upload_id", &upload_id);
            d.put_int("chunk_index", chunk_index);
            d.put_string("chunk_data", &chunk_data);
            ::flowlang::rustcmd::RustCmd::call("zzvzxl1934b7a4994wcf", d).get_string("a")
=======
            ::flowlang::rustcmd::RustCmd::call("zixhvt1a1921dffe4of5", d).get_object("a")
>>>>>>> origin/master
        }

    }
    pub mod flowdebug {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod search {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn index(lib: String) -> DataObject {
            let mut d = DataObject::new();
<<<<<<< HEAD
            d.put_string("jobid", &jobid);
            d.put_string("filename", &filename);
            d.put_string("uuid", &uuid);
            d.put_int("streamid", streamid);
            ::flowlang::rustcmd::RustCmd::call("jhhjzv18d3c130709s79", d).get_boolean("a")
=======
            d.put_string("lib", &lib);
            ::flowlang::rustcmd::RustCmd::call("liktqq1a1d0627555v2", d).get_object("a")
>>>>>>> origin/master
        }

        pub fn query(lib: String, ctl: String, kinds: String, query: String, limit: i64, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lib", &lib);
            d.put_string("ctl", &ctl);
            d.put_string("kinds", &kinds);
            d.put_string("query", &query);
            d.put_int("limit", limit);
            d.put_string("nn_sessionid", &nn_sessionid);
<<<<<<< HEAD
            ::flowlang::rustcmd::RustCmd::call("vqggnm18ce0962f77h41", d).get_int("a")
        }

        pub fn calculate_price(job: DataObject) -> i64 {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("rwjslg1929792650ey132", d).get_int("a")
        }

        pub fn dataset_thumbnails(id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("xstyok19ddabea7c9u138", d).get_string("a")
        }

        pub fn deletemyaccount(nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("usojnh196681eab3es1ba", d).get_string("a")
        }

        pub fn download(storeid: String, jobid: String, extension: String) -> String {
            let mut d = DataObject::new();
            d.put_string("storeid", &storeid);
            d.put_string("jobid", &jobid);
            d.put_string("extension", &extension);
            ::flowlang::rustcmd::RustCmd::call("tnhvhp18f5dd70d61o17", d).get_string("a")
        }

        pub fn finish(id: String, tk: String, data: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_string("tk", &tk);
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("nknijq18ccd24461dqc", d).get_string("a")
        }

        pub fn hold(id: String, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("hrhgqy18cdff1d4f3j150", d).get_string("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("uurxvo18ccd09cff1o14d", d).get_object("a")
        }

        pub fn job(permalink: String, jobid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("permalink", &permalink);
            d.put_string("jobid", &jobid);
            ::flowlang::rustcmd::RustCmd::call("ohvjth18cdb5eee1dr62", d).get_object("a")
        }

        pub fn jobs(permalink: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("permalink", &permalink);
            ::flowlang::rustcmd::RustCmd::call("skxphp18cdb5ca51eg5a", d).get_object("a")
        }

        pub fn join(nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("nzsywz18cdf79f2f6m44", d).get_string("a")
        }

        pub fn loras(nn_sessionid: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("rgsvtv18cf62e36d7m54", d).get_array("a")
        }

        pub fn permalink(nn_path: String, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("nn_path", &nn_path);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("juovhm18cdf27b025z4e", d).get_string("a")
        }

        pub fn progress(id: String, tk: String, data: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_string("tk", &tk);
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("myqswi18cd7a0dc5em55", d).get_string("a")
        }

        pub fn rebuild_index() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tgvhhv195905f1806p196", d).get_object("a")
        }

        pub fn register(uuid: String, pubkey: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("pubkey", &pubkey);
            ::flowlang::rustcmd::RustCmd::call("oiwrol18ccd038193h128", d).get_object("a")
        }

        pub fn resubmit(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("kushyt194dc0b4720t603", d).get_object("a")
        }

        pub fn status(nn_sessionid: String, permalink: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            d.put_string("permalink", &permalink);
            ::flowlang::rustcmd::RustCmd::call("nswhhx18d12bca315y536", d).get_object("a")
        }

        pub fn submit(job: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("wwlmgg18ccd07a0e4m140", d).get_object("a")
        }

        pub fn task(id: String, tk: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_string("tk", &tk);
            ::flowlang::rustcmd::RustCmd::call("qshnui18ccd050345u133", d).get_object("a")
        }

        pub fn withdraw(amt: i64, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_int("amt", amt);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("kvxsox191d313ecf4s209", d).get_string("a")
        }

        pub fn dataset_files(id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("jxtjpn19ddabffd93k13e", d).get_string("a")
        }

        pub fn dataset_update(payload: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("payload", payload);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("lzpspi1a0341ec531v1", d).get_object("a")
        }

        pub fn dataset_captions(jobid: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("whssht1a03e666a7bh1", d).get_object("a")
        }

    }
    pub mod health {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod history {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod home {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod instagram_to_lora {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod job {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn accept_result_file(jobid: String, streamid: i64) -> String {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_int("streamid", streamid);
            ::flowlang::rustcmd::RustCmd::call("qtyytn18d37f397dbn190", d).get_string("a")
        }

        pub fn delete_job(jobid: String, nn_sessionid: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("uvmkgg197bb9a09c9u3d", d).get_boolean("a")
        }

        pub fn info(jobid: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("nwkiyn18cdc6ccb6eu48", d).get_object("a")
        }

        pub fn lookup_storeid(jobid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            ::flowlang::rustcmd::RustCmd::call("wuipgt19087ece744p13", d).get_string("a")
        }

        pub fn lookup_trigger(jobid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            ::flowlang::rustcmd::RustCmd::call("hrkukv19088c10fbeqa5", d).get_string("a")
        }

        pub fn update_job(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("inwuky198c7ad4174x9c2", d).get_object("a")
        }

    }
    pub mod jobs {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn list_jobs(nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("zyrton18cdc4f2297s23", d).get_object("a")
        }

    }
    pub mod landing {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod list_sessions {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn list_users() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pzwjkg19c53b7b6c2pd1", d).get_array("a")
        }

        pub fn unload_users() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("svuwsw19c53b91c05re9", d).get_string("a")
        }

        pub fn calculate_job_duration_stats(job_type: String, basemodel: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("job_type", &job_type);
            d.put_string("basemodel", &basemodel);
            ::flowlang::rustcmd::RustCmd::call("sunlzh19c6cc6fc62q286", d).get_object("a")
        }

    }
    pub mod log {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn log_http_begin(timestamp: i64, loc: String, method: String, host: String, path: String, querystring: String, referer: String) -> String {
            let mut d = DataObject::new();
            d.put_int("timestamp", timestamp);
            d.put_string("loc", &loc);
            d.put_string("method", &method);
            d.put_string("host", &host);
            d.put_string("path", &path);
            d.put_string("querystring", &querystring);
            d.put_string("referer", &referer);
            ::flowlang::rustcmd::RustCmd::call("hlukvq1989eafe26bn1a", d).get_string("a")
        }

        pub fn query_http_logs(start_ts: i64, end_ts: i64, group_by: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("start_ts", start_ts);
            d.put_int("end_ts", end_ts);
            d.put_string("group_by", &group_by);
            ::flowlang::rustcmd::RustCmd::call("nunrqg1989ed1dff0z37", d).get_object("a")
        }

    }
    pub mod lora_to_image {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn load_lora_tags(storeid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("storeid", &storeid);
            ::flowlang::rustcmd::RustCmd::call("vrjxum1940e9f8563j269", d).get_object("a")
        }

        pub fn submit(job: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("zrryxt1941580e310v1e", d).get_object("a")
        }

    }
    pub mod merge_loras {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod promo {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn get_promo_list() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ojrngo19755be6657z21", d).get_array("a")
        }

        pub fn submit_promo(lora_id: String, url: String, displayname: String, nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("lora_id", &lora_id);
            d.put_string("url", &url);
            d.put_string("displayname", &displayname);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("vmlxyh197555226f2o285", d).get_string("a")
        }

    }
    pub mod promo_admin {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn approve_submission(submission_id: String, img_url: String) -> String {
            let mut d = DataObject::new();
            d.put_string("submission_id", &submission_id);
            d.put_string("img_url", &img_url);
            ::flowlang::rustcmd::RustCmd::call("twyxiq19756fe8456i82", d).get_string("a")
        }

        pub fn decline_submission(submission_id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("submission_id", &submission_id);
            ::flowlang::rustcmd::RustCmd::call("vrvpmz19757004d48n89", d).get_string("a")
        }

        pub fn download_promo_images() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pvjvtl19b18e77d34y8d", d).get_object("a")
        }

        pub fn set_submission_image_url(submission_id: String, img_url: String) -> String {
            let mut d = DataObject::new();
            d.put_string("submission_id", &submission_id);
            d.put_string("img_url", &img_url);
            ::flowlang::rustcmd::RustCmd::call("kltlng1983771e612s83", d).get_string("a")
        }

    }
    pub mod promo_countdown {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod select_basemodel {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod select_checkpoint {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod select_dataset {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod select_insta {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod select_urls {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod social {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn build_model_csv() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vghwzh19702c0d99du245", d).get_string("a")
        }

        pub fn build_model_index() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vwmthq193564f17b9m5b", d).get_object("a")
        }

        pub fn fetch_all_images() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hzsjsz196fa7ba77eh72", d).get_object("a")
        }

        pub fn fetch_model_data() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vtuggy197039d4143t429", d).get_array("a")
        }

        pub fn list() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("powoit197046ef24br17", d).get_array("a")
        }

        pub fn list_featured() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("otiqos192e3563d01j622", d).get_array("a")
        }

        pub fn list_model_images(version_id: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("version_id", &version_id);
            ::flowlang::rustcmd::RustCmd::call("ksnksn1935537aaeag8aa", d).get_array("a")
        }

        pub fn list_models() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tglzss192de1f9f8ar7d2", d).get_array("a")
        }

        pub fn list_models_with_stats() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vtikii19356be59c0r45", d).get_array("a")
        }

        pub fn set_featured(modelid: String, featured: bool) -> String {
            let mut d = DataObject::new();
            d.put_string("modelid", &modelid);
            d.put_boolean("featured", featured);
            ::flowlang::rustcmd::RustCmd::call("nmntmw192e358d918v62b", d).get_string("a")
        }

    }
    pub mod stats {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn jobs(start: i64, end: i64, exclude: DataArray) -> DataArray {
            let mut d = DataObject::new();
            d.put_int("start", start);
            d.put_int("end", end);
            d.put_array("exclude", exclude);
            ::flowlang::rustcmd::RustCmd::call("rqwlvs1915106f6ebr523", d).get_array("a")
        }

        pub fn pageloads(start: i64, end: i64, step: i64) -> DataArray {
            let mut d = DataObject::new();
            d.put_int("start", start);
            d.put_int("end", end);
            d.put_int("step", step);
            ::flowlang::rustcmd::RustCmd::call("yskyrv18e5299d3d4m181", d).get_array("a")
        }

        pub fn permalinks() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("onrkhn18dd197da4cl227", d).get_array("a")
        }

        pub fn safetensors() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lzwnoq18de66d4f88v1bd", d).get_array("a")
        }

        pub fn sales(start: i64, end: i64, step: i64) -> DataArray {
            let mut d = DataObject::new();
            d.put_int("start", start);
            d.put_int("end", end);
            d.put_int("step", step);
            ::flowlang::rustcmd::RustCmd::call("guuxtt19379355356o632", d).get_array("a")
        }

        pub fn users(start: i64, end: i64) -> DataArray {
            let mut d = DataObject::new();
            d.put_int("start", start);
            d.put_int("end", end);
            ::flowlang::rustcmd::RustCmd::call("hoiuql19337556d0ax37a", d).get_array("a")
        }

    }
    pub mod storytime {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod subject_selector {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod tag_editor {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod tip {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn prepare_tip(jarid: String, tip: String) -> String {
            let mut d = DataObject::new();
            d.put_string("jarid", &jarid);
            d.put_string("tip", &tip);
            ::flowlang::rustcmd::RustCmd::call("jlvjsw199b5d003ebj117", d).get_string("a")
        }

        pub fn tip(txcu: String, tipid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("txcu", &txcu);
            d.put_string("tipid", &tipid);
            ::flowlang::rustcmd::RustCmd::call("khtypp199b0bbc348j31a4", d).get_string("a")
        }

    }
    pub mod tokens {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn my_tipjar_id(nn_sessionid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("nxtlyy199b4ca8653t7a3", d).get_string("a")
        }

    }
    pub mod topnav {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod train {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod video_to_lora {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod select_fileupload {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod lora_to_mhm {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn submit(job: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("horxtz1a0a9d4f19en1", d).get_object("a")
        }

        pub fn load_lora_tags(storeid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("storeid", &storeid);
            ::flowlang::rustcmd::RustCmd::call("simokj1a0a9d4fa42t1", d).get_object("a")
        }

    }
    pub mod select_lora {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
}

pub mod hagarmap {
    pub mod hagarmap {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn fetch_layers() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xuwujq1a057976c2al23", d).get_object("a")
        }

    }
}

pub mod kb {
    pub mod platform_api {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod workflow {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod frontend {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod m2026_07 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod doctrine {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod nebula {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod camera {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod plan {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
}

pub mod minifig {
    pub mod minifig {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn check_for_job(uuid: String, tasks: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_array("tasks", tasks);
            ::flowlang::rustcmd::RustCmd::call("yonzix194ed099f12z26", d).get_object("a")
        }

        pub fn composite_job(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ryrppr19533f642c7t811", d).get_object("a")
        }

        pub fn download_from_store(store_id: String, file_path: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("store_id", &store_id);
            d.put_string("file_path", &file_path);
            ::flowlang::rustcmd::RustCmd::call("oujtox19605fdf4eco1b6", d).get_boolean("a")
        }

        pub fn get_stats() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tkrvjo19a9cee338fr32", d).get_object("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("gksnol18d84cb94f4ke8", d).get_object("a")
        }

        pub fn job(data: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("data", data);
            ::flowlang::rustcmd::RustCmd::call("pzpwxo18d864e7315x53", d).get_object("a")
        }

        pub fn unlock() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("uzmitt18d84f6871ah14b", d).get_object("a")
        }

        pub fn upload_to_store(file_path: String) -> String {
            let mut d = DataObject::new();
            d.put_string("file_path", &file_path);
            ::flowlang::rustcmd::RustCmd::call("nrqgls19605e79a8bq182", d).get_string("a")
        }

        pub fn set_polling(polling: bool) -> String {
            let mut d = DataObject::new();
            d.put_boolean("polling", polling);
            ::flowlang::rustcmd::RustCmd::call("yvpgzh19e756a8c45q14e1", d).get_string("a")
        }

    }
}

pub mod nebula {
    pub mod lighthouse {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod nebula {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn add_member(servicename: String, peer: String, ipaddress: String, groups: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            d.put_string("peer", &peer);
            d.put_string("ipaddress", &ipaddress);
            d.put_string("groups", &groups);
            ::flowlang::rustcmd::RustCmd::call("sisygw184fc3f0cffp14", d).get_object("a")
        }

        pub fn build_config(servicename: String) -> String {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("ynjosj184fc757ea6g8c", d).get_string("a")
        }

        pub fn create_network(name: String, subnet: String, port: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("name", &name);
            d.put_string("subnet", &subnet);
            d.put_string("port", &port);
            ::flowlang::rustcmd::RustCmd::call("srmvjz184fc93489dscf", d).get_object("a")
        }

        pub fn info() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vonhpn184fcbcae11r12c", d).get_object("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("rvhgkr190c3084286y3de", d).get_object("a")
        }

        pub fn install_release(url: String, version: String) -> String {
            let mut d = DataObject::new();
            d.put_string("url", &url);
            d.put_string("version", &version);
            ::flowlang::rustcmd::RustCmd::call("ujwsot184fcf29e32j1a2", d).get_string("a")
        }

        pub fn install_service(servicename: String) -> String {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("lgnhmm184fe27c57dt3", d).get_string("a")
        }

        pub fn join_network(servicename: String, subnet: String, ipaddress: String, port: String, owner: String, ca_crt: String, host_crt: String, host_key: String, lighthouses: DataObject, groups: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            d.put_string("subnet", &subnet);
            d.put_string("ipaddress", &ipaddress);
            d.put_string("port", &port);
            d.put_string("owner", &owner);
            d.put_string("ca_crt", &ca_crt);
            d.put_string("host_crt", &host_crt);
            d.put_string("host_key", &host_key);
            d.put_object("lighthouses", lighthouses);
            d.put_string("groups", &groups);
            ::flowlang::rustcmd::RustCmd::call("omjmup184fe38c98ej2a", d).get_object("a")
        }

        pub fn members(servicename: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("jymqyq184fe430846i41", d).get_object("a")
        }

        pub fn restart_service(servicename: String) -> String {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("jvqmnp184fe4a3043p52", d).get_string("a")
        }

        pub fn save_config(servicename: String, config: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            d.put_object("config", config);
            ::flowlang::rustcmd::RustCmd::call("qznznz184fca6baaclfb", d).get_object("a")
        }

        pub fn start(servicename: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("hpsujs190c1e02ff6o143", d).get_object("a")
        }

        pub fn start_service(servicename: String) -> String {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("mppkug184fe8f5a97rea", d).get_string("a")
        }

        pub fn stop_service(servicename: String) -> String {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("jqlvpv184fe9036e4ked", d).get_string("a")
        }

        pub fn uninstall_service(servicename: String) -> String {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("pvwytp1855e18b651y18", d).get_string("a")
        }

        pub fn remove_member(servicename: String, peer: String) -> String {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            d.put_string("peer", &peer);
            ::flowlang::rustcmd::RustCmd::call("lnrqmk19ff0944578v1", d).get_string("a")
        }

        pub fn stop(servicename: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            ::flowlang::rustcmd::RustCmd::call("kzitxo1a03e29c32bk1", d).get_object("a")
        }

        pub fn set_boot(servicename: String, enabled: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            d.put_boolean("enabled", enabled);
            ::flowlang::rustcmd::RustCmd::call("riwrxj1a03e2afc73o1", d).get_object("a")
        }

        pub fn releases() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ugmpxx1a03e2b03e0p1", d).get_object("a")
        }

        pub fn endpoints(servicename: String, observe: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            d.put_string("observe", &observe);
            ::flowlang::rustcmd::RustCmd::call("gnnlzm1a03e2ba6c8y1", d).get_object("a")
        }

        pub fn update_hosts(servicename: String, hosts: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("servicename", &servicename);
            d.put_object("hosts", hosts);
            ::flowlang::rustcmd::RustCmd::call("rrpqpp1a03e2baf27y1", d).get_object("a")
        }

    }
    pub mod network {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod member {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

=======
            ::flowlang::rustcmd::RustCmd::call("rmyhtz1a1d062caa1m4", d).get_object("a")
        }

        pub fn status() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xxnqrs1a1d063005aq6", d).get_object("a")
        }

>>>>>>> origin/master
    }
}

pub mod peer {
    pub mod headsup {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod peer {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn discovery() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mlrhvx183e6eabd19xb4", d).get_object("a")
        }

        pub fn info(nn_sessionid: String, uuid: Data, salt: Data) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            d.set_property("uuid", uuid);
            d.set_property("salt", salt);
            ::flowlang::rustcmd::RustCmd::call("tkwkml18390d46728m8", d).get_object("a")
        }

        pub fn local(request: DataObject, nn_session: DataObject, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("request", request);
            d.put_object("nn_session", nn_session);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("nylhvq183f6b61e43oc2", d).get_object("a")
        }

        pub fn peers() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ywokvt1838c110d92l8", d).get_array("a")
        }

        pub fn remote(nn_path: String, nn_params: DataObject, nn_headers: DataObject) -> DataBytes {
            let mut d = DataObject::new();
            d.put_string("nn_path", &nn_path);
            d.put_object("nn_params", nn_params);
            d.put_object("nn_headers", nn_headers);
            ::flowlang::rustcmd::RustCmd::call("txnvil183f6ffdf58w1d", d).get_bytes("a")
        }

        pub fn peer_key(uuid: String, action: String, publickey: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("action", &action);
            d.put_string("publickey", &publickey);
            ::flowlang::rustcmd::RustCmd::call("xsjxyj1a1f8e3c8bej1", d).get_object("a")
        }

        pub fn connect_back(addresses: DataArray, port: i64, nn_session: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_array("addresses", addresses);
            d.put_int("port", port);
            d.put_object("nn_session", nn_session);
            ::flowlang::rustcmd::RustCmd::call("ihhmto1a23bf18a31j3f", d).get_object("a")
        }

    }
    pub mod peer_model {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod reboot {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hygrki1842eac55a9w2a", d).get_object("a")
        }

        pub fn reboot() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("jmhvzv1843439faa0i305", d).get_object("a")
        }

    }
    pub mod service {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn close_stream(uuid: String, streamid: i64, write: bool) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_int("streamid", streamid);
            d.put_boolean("write", write);
            ::flowlang::rustcmd::RustCmd::call("zqxtsm18d3d4ef2b3j101", d).get_object("a")
        }

        pub fn discovery() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vtxmqr183e5ff3ef5u82", d).get_string("a")
        }

        pub fn exec(uuid: String, app: String, cmd: String, params: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("app", &app);
            d.put_string("cmd", &cmd);
            d.put_object("params", params);
            ::flowlang::rustcmd::RustCmd::call("nmojwg18386b2f0d2n2", d).get_object("a")
        }

        pub fn get_stream(uuid: String, stream_id: i64) -> DataBytes {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_int("stream_id", stream_id);
            ::flowlang::rustcmd::RustCmd::call("hlmugl188ab38379arb5", d).get_bytes("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("grvupm18379e9a159n8", d).get_object("a")
        }

        pub fn listen(ipaddr: String, port: i64) -> i64 {
            let mut d = DataObject::new();
            d.put_string("ipaddr", &ipaddr);
            d.put_int("port", port);
            ::flowlang::rustcmd::RustCmd::call("irxuhn18379cef5bcp4", d).get_int("a")
        }

        pub fn listen_udp(ipaddr: String, port: i64) -> i64 {
            let mut d = DataObject::new();
            d.put_string("ipaddr", &ipaddr);
            d.put_int("port", port);
            ::flowlang::rustcmd::RustCmd::call("rgxowg183ad6b7a12u6", d).get_int("a")
        }

        pub fn maintenance() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("rjntml18385b15b5ch0", d).get_string("a")
        }

        pub fn new_stream(uuid: String) -> i64 {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            ::flowlang::rustcmd::RustCmd::call("myuvuz18d36f76d2cg3", d).get_int("a")
        }

        pub fn session_expire(user: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("user", user);
            ::flowlang::rustcmd::RustCmd::call("lvvzvn183bd066566j4", d).get_object("a")
        }

        pub fn stream_write(uuid: String, stream_id: i64, data: DataBytes) -> bool {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_int("stream_id", stream_id);
            d.put_bytes("data", data);
            ::flowlang::rustcmd::RustCmd::call("pmumpq18d39a2594cp3", d).get_boolean("a")
        }

        pub fn tcp_connect(uuid: String, ipaddr: String, port: i64) -> bool {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("ipaddr", &ipaddr);
            d.put_int("port", port);
            ::flowlang::rustcmd::RustCmd::call("ltnpiq18385ba6cc7u3", d).get_boolean("a")
        }

        pub fn udp_connect(ipaddr: String, port: i64) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("ipaddr", &ipaddr);
            d.put_int("port", port);
            ::flowlang::rustcmd::RustCmd::call("gloivk183adf03115od", d).get_object("a")
        }

        pub fn connection_status(uuid: String) -> DataArray {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            ::flowlang::rustcmd::RustCmd::call("kvvslq1a23895946fp9b", d).get_array("a")
        }

        pub fn exec_via(uuid: String, mode: String, app: String, cmd: String, params: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("mode", &mode);
            d.put_string("app", &app);
            d.put_string("cmd", &cmd);
            d.put_object("params", params);
            ::flowlang::rustcmd::RustCmd::call("ymihwq1a2389e7eb0s29", d).get_object("a")
        }

    }
    pub mod peer_select {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
}

<<<<<<< HEAD
pub mod runtime {
}

pub mod scratch {
    pub mod scratch {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

    }
    pub mod stripe {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn sync(api_key: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("api_key", &api_key);
            ::flowlang::rustcmd::RustCmd::call("myhkkw1a0c0e6e7d1j2", d).get_object("a")
        }

    }
}

=======
>>>>>>> origin/master
pub mod security {
    pub mod security {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn current_user(nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("ihxsxh18410251dfapf7", d).get_object("a")
        }

        pub fn deleteuser(id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            ::flowlang::rustcmd::RustCmd::call("jszjgy1836bfe023ckc", d).get_string("a")
        }

        pub fn groups() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("qjmvtm1836b1bc850o9", d).get_array("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("suvlkp1846cfa2235q2c", d).get_object("a")
        }

        pub fn setuser(id: String, displayname: String, password: String, groups: DataArray, keepalive: Data, address: Data, port: Data) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("id", &id);
            d.put_string("displayname", &displayname);
            d.put_string("password", &password);
            d.put_array("groups", groups);
            d.set_property("keepalive", keepalive);
            d.set_property("address", address);
            d.set_property("port", port);
            ::flowlang::rustcmd::RustCmd::call("soqxoo1836bb51d5dy2", d).get_object("a")
        }

        pub fn users() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("ysnihn1836b0814aen5", d).get_object("a")
        }

    }
}

<<<<<<< HEAD
pub mod storage {
    pub mod storage {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn authorize_download(pub_key: String, store_id: String) -> String {
            let mut d = DataObject::new();
            d.put_string("pub_key", &pub_key);
            d.put_string("store_id", &store_id);
            ::flowlang::rustcmd::RustCmd::call("tptwvn195fcccd48ez320", d).get_string("a")
        }

        pub fn authorize_upload(pub_key: String) -> String {
            let mut d = DataObject::new();
            d.put_string("pub_key", &pub_key);
            ::flowlang::rustcmd::RustCmd::call("jskoxr195fc4b83b4k202", d).get_string("a")
        }

        pub fn fetch(storeid: String, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("storeid", &storeid);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("lkphmi18ec55a27c3y4f", d).get_object("a")
        }

        pub fn get(uuid: String, storeid: String) -> String {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("storeid", &storeid);
            ::flowlang::rustcmd::RustCmd::call("ztitoz18ec5ba6e67l128", d).get_string("a")
        }

        pub fn init() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("sngjmi195f8ca2468r611", d).get_object("a")
        }

        pub fn nfs_mount(remote: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("remote", &remote);
            ::flowlang::rustcmd::RustCmd::call("rppxxn1911dc551bbt678", d).get_object("a")
        }

        pub fn nfs_save() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("myzqwi1911dca5c68m686", d).get_object("a")
        }

        pub fn put(uuid: String, path: String) -> String {
            let mut d = DataObject::new();
            d.put_string("uuid", &uuid);
            d.put_string("path", &path);
            ::flowlang::rustcmd::RustCmd::call("zppnun18ec59bd0acke2", d).get_string("a")
        }

        pub fn store(len: i64, nn_sessionid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_int("len", len);
            d.put_string("nn_sessionid", &nn_sessionid);
            ::flowlang::rustcmd::RustCmd::call("hgthyv18ec52c5298h297", d).get_object("a")
        }

    }
}

pub mod trainmore {
    pub mod common {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn default_bad_tags() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("xtojkw195d8a0dd79z29d", d).get_array("a")
        }

        pub fn download_checkpoint(checkpoint: String) -> String {
            let mut d = DataObject::new();
            d.put_string("checkpoint", &checkpoint);
            ::flowlang::rustcmd::RustCmd::call("mwjpgg195d8d8b661w82", d).get_string("a")
        }

        pub fn install_realesrgan() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("tmuxqz195d2bfcdf8rfe", d).get_object("a")
        }

        pub fn install_smiling_wolf() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pjwltt195d2bed70eqf9", d).get_object("a")
        }

        pub fn load_dataset_tags(dir: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("dir", &dir);
            ::flowlang::rustcmd::RustCmd::call("uomzun195d3068f32x1a0", d).get_object("a")
        }

        pub fn parse_tags(tags: DataObject, bad_tags: DataArray) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("tags", tags);
            d.put_array("bad_tags", bad_tags);
            ::flowlang::rustcmd::RustCmd::call("ymhvwp195d894a31bw27a", d).get_object("a")
        }

        pub fn pg_bad_tags() -> DataArray {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("lzwysi195d899877eg287", d).get_array("a")
        }

        pub fn pull_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("oosgmy195d2b439f9hdb", d).get_object("a")
        }

        pub fn tags_to_prompt(o: DataObject, trigger: String, gender: String, num_tags: i64, random: bool) -> String {
            let mut d = DataObject::new();
            d.put_object("o", o);
            d.put_string("trigger", &trigger);
            d.put_string("gender", &gender);
            d.put_int("num_tags", num_tags);
            d.put_boolean("random", random);
            ::flowlang::rustcmd::RustCmd::call("tmukxz195d89cb3aaj291", d).get_string("a")
        }

        pub fn write_lora_tags(lora_path: String, tags: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("lora_path", &lora_path);
            d.put_object("tags", tags);
            ::flowlang::rustcmd::RustCmd::call("jhllsn195d3080ae7h1a6", d).get_object("a")
        }

        pub fn get_gpu_name() -> String {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("iruzjh19d106046fco1287", d).get_string("a")
        }

        pub fn capture_captions(jobid: String, captions: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_string("jobid", &jobid);
            d.put_object("captions", captions);
            ::flowlang::rustcmd::RustCmd::call("kzpqmw1a035f641a9u1", d).get_string("a")
        }

        pub fn restore_captions(storeid: String, jobid: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("storeid", &storeid);
            d.put_string("jobid", &jobid);
            ::flowlang::rustcmd::RustCmd::call("mhppnt1a035f687d3p3", d).get_object("a")
        }

        pub fn ensure_trigger(dir: String, trigger: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("dir", &dir);
            d.put_string("trigger", &trigger);
            ::flowlang::rustcmd::RustCmd::call("prrjlt1a0364b5673v1", d).get_object("a")
        }

        pub fn load_user_captions(dir: String) -> DataObject {
            let mut d = DataObject::new();
            d.put_string("dir", &dir);
            ::flowlang::rustcmd::RustCmd::call("totsmo1a03e84382bs1", d).get_object("a")
        }

    }
    pub mod ernie {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("syhsuv19daf9d1032y62f", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ykxptg19daf9f5ffeq637", d).get_string("a")
        }

    }
    pub mod flux {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("mkvtvi195d876081el231", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ygknil195d882e57dz250", d).get_string("a")
        }

    }
    pub mod flux2 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("oozopi19acb6eab1dk30e9", d).get_object("a")
        }

        pub fn install_klein() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("nxkliu19ce95c43e9x26a", d).get_object("a")
        }

        pub fn train(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("hplmny19ad08654c6r3c30", d).get_object("a")
        }

        pub fn train_klein(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("rzyhls19ce9aa8cfat32", d).get_string("a")
        }

    }
    pub mod hunyuan {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("srzklw195d2bc9dc8uf1", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("jlqxhy195d2c4eee3p10d", d).get_string("a")
        }

    }
    pub mod ideogram4 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("urkkvn19f056f3fd4wf1d", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("opjugz19f057286acwf28", d).get_string("a")
        }

        pub fn add_trigger_to_captions(dir: String, trigger: String) -> bool {
            let mut d = DataObject::new();
            d.put_string("dir", &dir);
            d.put_string("trigger", &trigger);
            ::flowlang::rustcmd::RustCmd::call("gytzkj19f14a28084j60", d).get_boolean("a")
        }

    }
    pub mod ltx2 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn caption_videos(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("wluwlt19c11fcdf4as72", d).get_object("a")
        }

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("pvtpgn19c0599c05fg174", d).get_object("a")
        }

        pub fn process_dataset(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("lmnyzz19c159bea59s87", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("tjllqw19c15b128b2nb8", d).get_string("a")
        }

    }
    pub mod qweni {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("rlspsi1996328c3abm227", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("kuoris199633b56d6g253", d).get_string("a")
        }

    }
    pub mod sdxl {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hhvrpk195d8ccd7eco61", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("httuto195d8d49d13h75", d).get_string("a")
        }

    }
    pub mod trainmore {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn dataset_to_lora(job: DataObject) -> DataObject {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("rrhzxh195d2aefa0fobf", d).get_object("a")
        }

    }
    pub mod wan {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("vuigvv1964404049aw156", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("xpniiq19648ed99a9qc8", d).get_string("a")
        }

    }
    pub mod wan22 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hlvtqh198f0b16bffoa64", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("knjqvm198f0c076a8ia87", d).get_string("a")
        }

    }
    pub mod zimg {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("hqwiyi19af00bc9ecyab2", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("ptimix19af0299c34naf6", d).get_string("a")
        }

    }
    pub mod krea2 {
        use ::ndata::dataobject::DataObject;
        use ::ndata::dataarray::DataArray;
        use ::ndata::databytes::DataBytes;
        use ::ndata::data::Data;

        pub fn install() -> DataObject {
            let d = DataObject::new();
            ::flowlang::rustcmd::RustCmd::call("wxrkqx19f38c73d93q1ef", d).get_object("a")
        }

        pub fn train(job: DataObject) -> String {
            let mut d = DataObject::new();
            d.put_object("job", job);
            ::flowlang::rustcmd::RustCmd::call("pgnpnk19f47d33bf7n382", d).get_string("a")
        }

    }
}

=======
>>>>>>> origin/master

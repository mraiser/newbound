// Every moon this device's installed apps declare (data/<lib>/_ASSETS/moons.json), checked: [{moon, lib, name, what, cmd, scope, color, icon, open?}].
let mut a = DataArray::new();
for k in moon_kinds() { a.push_object(k); }
reply_list(a)

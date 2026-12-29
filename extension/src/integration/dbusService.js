import Gio from 'gi://Gio';

const id = 'io.github.kant.Launcher';
const xml = `<node><interface name="${id}">
    <method name="Open"><arg type="b" direction="out"/></method>
    <method name="Close"><arg type="b" direction="out"/></method>
    <method name="Toggle"><arg type="b" direction="out"/></method>
    <method name="GetState"><arg type="s" direction="out"/></method>
</interface></node>`;

export class Service {
    constructor(activation) {
        this.owner = Gio.bus_own_name(Gio.BusType.SESSION, id,
            Gio.BusNameOwnerFlags.DO_NOT_QUEUE, null, connection => {
                if (!this.owner)
                    return;
                this.object = Gio.DBusExportedObject.wrapJSObject(xml, {
                    Open: () => activation.open(),
                    Close: () => activation.close(),
                    Toggle: () => activation.toggle(),
                    GetState: () => activation.getState(),
                });
                this.object.export(connection, '/io/github/kant/Launcher');
            }, () => {
                this.unexport();
                if (this.owner)
                    console.warn('[KANT] Activation bus name unavailable');
            });
    }

    unexport() {
        this.object?.unexport();
        this.object = null;
    }

    destroy() {
        this.unexport();
        Gio.bus_unown_name(this.owner);
        this.owner = 0;
    }
}

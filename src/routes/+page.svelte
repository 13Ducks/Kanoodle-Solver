<script>
    import "./app.css";
    import { replaceState } from "$app/navigation";
    import App from "../components/App.svelte";

    function replaceUrl(hash) {
        // The first update can run during hydration, before Kit has its root.
        queueMicrotask(() => replaceState(hash, {}));
    }
</script>

<App {replaceUrl} />

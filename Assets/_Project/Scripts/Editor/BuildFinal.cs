using UnityEditor;
using UnityEngine;

namespace SomeonesHome.EditorTools
{
    /// <summary>Builds de entrega (Semana 16). Menú Someone's Home/Build Final o línea de comandos con -executeMethod.</summary>
    public static class BuildFinal
    {
        static readonly string[] Scenes = { "Assets/_Project/Scenes/Hito3_Main.unity" };

        [MenuItem("Someone's Home/Build Final/Windows")]
        public static void Windows() => Build(BuildTarget.StandaloneWindows64, "Builds/Build_Final/SomeonesHome.exe");

        [MenuItem("Someone's Home/Build Final/Linux")]
        public static void Linux() => Build(BuildTarget.StandaloneLinux64, "Builds/Linux/SomeonesHome.x86_64");

        /// <summary>WebGL para jugar en el navegador (itch.io): Gzip + decompression fallback, porque itch.io
        /// no envía las cabeceras Content-Encoding que necesitan los archivos comprimidos de Unity.</summary>
        [MenuItem("Someone's Home/Build Final/WebGL (itch.io)")]
        public static void WebGL()
        {
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
            PlayerSettings.WebGL.decompressionFallback = true;
            Build(BuildTarget.WebGL, "Builds/WebGL");
        }

        static void Build(BuildTarget target, string path)
        {
            var r = BuildPipeline.BuildPlayer(new BuildPlayerOptions
            {
                scenes = Scenes, locationPathName = path, target = target, options = BuildOptions.None
            }).summary;
            Debug.Log($"[BuildFinal] {target}: {r.result} · {r.totalSize / 1048576} MB · {r.totalErrors} errores · {r.totalTime}");
            if (Application.isBatchMode) EditorApplication.Exit(r.result == UnityEditor.Build.Reporting.BuildResult.Succeeded ? 0 : 1);
        }
    }
}

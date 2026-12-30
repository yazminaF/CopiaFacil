package cl.yamifuentes.copiafacil;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.util.Locale;

public class Main extends Activity {

  WebView w;
  ValueCallback<Uri[]> callback;
  TextToSpeech voice;
  Uri photo;
  String base = "https://appassets.androidplatform.net/";

  public void onCreate(Bundle b) {
    super.onCreate(b);
    photo = Uri.parse("content://" + getPackageName() + ".photo/scan.jpg");
    getWindow().setStatusBarColor(0xff075d40);
    new File(getCacheDir(), "scan.jpg").delete();
    w = new WebView(this);
    setContentView(w);
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true);
    s.setBlockNetworkLoads(true);
    w.addJavascriptInterface(new Bridge(), "Copia");
    w.setWebViewClient(
      new WebViewClient() {
        public boolean shouldOverrideUrlLoading(
          WebView v,
          WebResourceRequest r
        ) {
          return true;
        }

        public WebResourceResponse shouldInterceptRequest(
          WebView v,
          WebResourceRequest r
        ) {
          String u = r.getUrl().toString();
          if (!u.startsWith(base)) return null;
          String f = r.getUrl().getPath().substring(1);
          if (!f.matches("[A-Za-z0-9_.-]+")) return null;
          String type =
            f.endsWith(".js") || f.endsWith(".mjs")
              ? "application/javascript"
              : f.endsWith(".wasm") ? "application/wasm" : f.endsWith(".png")
                ? "image/png"
                : f.endsWith(".html")
                  ? "text/html"
                  : "application/octet-stream";
          try {
            return new WebResourceResponse(type, type.startsWith("text") ? "UTF-8" : null, getAssets().open(f));
          } catch (Exception e) {
            return null;
          }
        }
      }
    );
    w.setWebChromeClient(
      new WebChromeClient() {
        public boolean onShowFileChooser(
          WebView v,
          ValueCallback<Uri[]> c,
          FileChooserParams p
        ) {
          if (callback != null) callback.onReceiveValue(null);
          callback = c;
          try {
            if (p.isCaptureEnabled()) {
              Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
              intent.putExtra(MediaStore.EXTRA_OUTPUT, photo);
              intent.setClipData(ClipData.newRawUri("", photo));
              intent.addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION |
                  Intent.FLAG_GRANT_WRITE_URI_PERMISSION
              );
              startActivityForResult(intent, 2);
            } else {
              Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
              intent.addCategory(Intent.CATEGORY_OPENABLE);
              intent.setType(
                p.getAcceptTypes().length > 0
                  ? p.getAcceptTypes()[0]
                  : "image/*"
              );
              startActivityForResult(intent, 1);
            }
          } catch (Exception e) {
            callback = null;
            c.onReceiveValue(null);
            android.widget.Toast.makeText(
              Main.this,
              "Usa Elegir imagen",
              1
            ).show();
          }
          return true;
        }
      }
    );
    w.loadUrl(base + "index.html");
  }

  protected void onActivityResult(int req, int code, Intent data) {
    super.onActivityResult(req, code, data);
    if (callback != null) {
      Uri u =
        code != RESULT_OK
          ? null
          : req == 2
            ? photo
            : data == null
              ? null
              : data.getData();
      if (
        u != null &&
        (!"content".equals(u.getScheme()) ||
          (req == 1 && photo.getAuthority().equals(u.getAuthority())))
      ) u = null;
      callback.onReceiveValue(u == null ? null : new Uri[] { u });
      callback = null;
    }
  }

  boolean prompting, passed;

  void gate(boolean enable) {
    if (prompting) return;
    prompting = true;
    w.setVisibility(View.INVISIBLE);
    new android.hardware.biometrics.BiometricPrompt.Builder(this)
      .setTitle("CopiaFácil")
      .setSubtitle("Confirma tu identidad")
      .setNegativeButton("Cancelar", getMainExecutor(), (d, i) ->
        failed(enable)
      )
      .build()
      .authenticate(
        new CancellationSignal(),
        getMainExecutor(),
        new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback() {
          public void onAuthenticationSucceeded(
            android.hardware.biometrics.BiometricPrompt.AuthenticationResult result
          ) {
            prompting = false;
            passed = true;
            w.setVisibility(View.VISIBLE);
            if (enable) getPreferences(0)
              .edit()
              .putBoolean("bio", true)
              .apply();
          }

          public void onAuthenticationError(int code, CharSequence msg) {
            failed(enable);
          }
        }
      );
  }

  void failed(boolean enable) {
    prompting = false;
    if (enable) {
      w.setVisibility(View.VISIBLE);
      w.evaluateJavascript("settings()", null);
      android.widget.Toast.makeText(
        this,
        "No se activó la biometría",
        1
      ).show();
    } else finish();
  }

  protected void onResume() {
    super.onResume();
    if (getPreferences(0).getBoolean("bio", false) && !passed) gate(false);
  }

  protected void onStop() {
    super.onStop();
    if (!prompting && getPreferences(0).getBoolean("bio", false)) {
      passed = false;
      w.setVisibility(View.INVISIBLE);
    }
  }

  public class Bridge {

    @JavascriptInterface
    public boolean bioOn() {
      return getPreferences(0).getBoolean("bio", false);
    }

    @JavascriptInterface
    public void bio(boolean enabled) {
      runOnUiThread(() -> {
        if (enabled) gate(true);
        else getPreferences(0).edit().putBoolean("bio", false).apply();
      });
    }

    @JavascriptInterface
    public void copy(String t) {
      runOnUiThread(() -> {
        ClipData d = ClipData.newPlainText("CopiaFácil", t);
        PersistableBundle b = new PersistableBundle();
        b.putBoolean("android.content.extra.IS_SENSITIVE", true);
        d.getDescription().setExtras(b);
        getSystemService(ClipboardManager.class).setPrimaryClip(d);
      });
    }

    @JavascriptInterface
    public void send(String t) {
      runOnUiThread(() ->
        startActivity(
          Intent.createChooser(
            new Intent(Intent.ACTION_SEND)
              .setType("text/plain")
              .putExtra(Intent.EXTRA_TEXT, t),
            "Compartir datos"
          )
        )
      );
    }

    @JavascriptInterface
    public void say(String t) {
      runOnUiThread(() -> {
        if (voice == null) voice = new TextToSpeech(Main.this, status -> {
          if (status == 0) {
            voice.setLanguage(new Locale("es", "CL"));
            voice.speak(t, 0, null, "cf");
          }
        });
        else voice.speak(t, 0, null, "cf");
      });
    }

    @JavascriptInterface
    public void clearPhoto() {
      new File(getCacheDir(), "scan.jpg").delete();
    }
  }

  public void onBackPressed() {
    w.evaluateJavascript("window.goBack && goBack()", s -> {
      if (!"true".equals(s)) finish();
    });
  }

  protected void onDestroy() {
    if (voice != null) voice.shutdown();
    w.destroy();
    new File(getCacheDir(), "scan.jpg").delete();
    super.onDestroy();
  }
}

package org.finalfade.samuraijack;

import android.app.Activity;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.util.*;

public final class Game extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private WebView screen;
    private boolean active;
    private boolean backPressed;
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(5894);
        }
    }
    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.rgb(12,14,20));
        frame.setOnApplyWindowInsetsListener((v,insets)->{
            DisplayCutout cut = insets.getDisplayCutout();
            int x=0,y=0,r=0,b=0;
            if (cut!=null) {
                x=cut.getSafeInsetLeft(); y=cut.getSafeInsetTop();
                r=cut.getSafeInsetRight(); b=cut.getSafeInsetBottom();
            }
            if(Build.VERSION.SDK_INT>=30) {
                android.graphics.Insets ime=insets.getInsets(WindowInsets.Type.ime());
                b=Math.max(b,ime.bottom);
            }
            v.setPadding(x,y,r,b);
            return insets;
        });
        screen = new WebView(this);
        frame.addView(screen,new FrameLayout.LayoutParams(-1,-1));
        setContentView(frame);
        screen.setBackgroundColor(Color.rgb(12,14,20));
        screen.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings opts=screen.getSettings();
        opts.setJavaScriptEnabled(true);
        opts.setDomStorageEnabled(true);
        opts.setMediaPlaybackRequiresUserGesture(false);
        opts.setAllowFileAccess(false);
        opts.setAllowContentAccess(false);
        opts.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        opts.setSupportZoom(false);
        opts.setBlockNetworkLoads(true);
        screen.setWebViewClient(new LocalClient(getAssets()));
        immersive();
        screen.loadUrl("https://"+HOST+"/index.html");
    }
    final class LocalClient extends WebViewClient {
        final AssetManager manager;
        LocalClient(AssetManager m) { manager=m; }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        private WebResourceResponse reject() {
            return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
            Uri u=req.getUrl();
            if (!"https".equals(u.getScheme()) || !HOST.equals(u.getAuthority()) || !"GET".equals(req.getMethod())) return reject();
            String path=u.getPath();
            if (path==null || path.contains("..") || !path.matches("/[A-Za-z0-9_./-]+")) return reject();
            String mime;
            if (path.equals("/index.html") && req.isForMainFrame()) mime="text/html";
            else if(path.endsWith(".js")) mime="application/javascript";
            else if(path.endsWith(".css")) mime="text/css";
            else if(path.endsWith(".wasm")) mime="application/wasm";
            else if(path.endsWith(".svg")) mime="image/svg+xml";
            else if(path.equals("/game/jack.swf")) mime="application/x-shockwave-flash";
            else return reject();
            try {
                return new WebResourceResponse(mime, mime.startsWith("text/") || mime.endsWith("javascript") ? "UTF-8" : null,
                    200,"OK",Collections.singletonMap("Cache-Control","no-store"),manager.open(path.substring(1)));
            } catch (IOException e) {return reject();}
        }
        @Override public void onPageFinished(WebView v,String url) {
            if (!active) v.evaluateJavascript("window.freezeGame && freezeGame()",null);
        }
    }
    @Override protected void onPause() {
        active=false;
        if (screen!=null) {
            screen.evaluateJavascript("window.freezeGame && freezeGame()",null);
            screen.onPause();
        }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        active=true;
        if(screen!=null) screen.onResume();
        immersive();
    }
    @Override public void onBackPressed() {
        if (screen==null || backPressed) return;
        backPressed=true;
        screen.evaluateJavascript("window.gameBack ? gameBack() : false", result->{
            backPressed=false;
            if(!"true".equals(result) && !isFinishing()) moveTaskToBack(true);
        });
    }
    @Override protected void onDestroy() {
        if (screen!=null) {
            ((ViewGroup)screen.getParent()).removeView(screen);
            screen.destroy(); screen=null;
        }
        super.onDestroy();
    }
}

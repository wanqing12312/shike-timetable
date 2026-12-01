package com.shike.timetable;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import android.net.http.SslError;
import org.json.JSONObject;

public class CampusPortalActivity extends Activity {
    private static final String DESKTOP_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    private WebView webView;
    private TextView portalStatus;
    private String loginUrl;
    private final Handler scanHandler = new Handler(Looper.getMainLooper());
    private boolean scheduleDelivered = false;
    private String lastScanState = "";
    private int scanCount = 0;
    private final Runnable scanTask = new Runnable() {
        @Override public void run() {
            if (webView == null || scheduleDelivered) return;
            if (isSchoolPageUrl(webView.getUrl())) {
                scanCount++;
                webView.evaluateJavascript(SCRAPER_SCRIPT, result -> {
                    if (scheduleDelivered) return;
                    try {
                        if (result == null || result.equals("null")) throw new Exception("脚本未返回数据");
                        String raw = new org.json.JSONArray("[" + result + "]").getString(0);
                        JSONObject data = new JSONObject(raw);
                        String phase = data.optString("state", "error");
                        if (phase.equals("success")) {
                            org.json.JSONArray entries = data.getJSONArray("entries");
                            if (entries.length() == 0) throw new Exception("没有课程记录");
                            for (int i = 0; i < entries.length(); i++) {
                                JSONObject entry = entries.getJSONObject(i);
                                if (!entry.optBoolean("extra") && entry.optString("title").trim().isEmpty())
                                    throw new Exception("课程名称为空");
                            }
                            scheduleDelivered = true;
                            scanHandler.removeCallbacks(scanTask);
                            setPortalStatus("已读取 " + entries.length() + " 条课程，正在返回拾课…");
                            Intent intent = new Intent();
                            data.remove("state");
                            intent.putExtra("schedule", data.toString());
                            setResult(Activity.RESULT_OK, intent);
                            finish();
                            return;
                        }
                        String state = phase + "|" + data.optString("message");
                        if (state.equals(lastScanState) && scanCount % 5 != 0) return;
                        lastScanState = state;
                        if (phase.equals("waiting:table"))
                            setPortalStatus("检测第 " + scanCount + " 次：未找到课表表格。请打开网页版课表并点“查询”。");
                        else if (phase.equals("waiting:entries"))
                            setPortalStatus("检测第 " + scanCount + " 次：已找到表格，等待课程加载。请点“查询”。");
                        else
                            setPortalStatus("课表解析出错：" + data.optString("message", "未知错误"));
                    } catch (Exception error) {
                        setPortalStatus("课表检测回传失败：" + error.getMessage());
                    }
                });
            } else if (scanCount == 0) {
                setPortalStatus("等待学校页面加载；请确认网络连接或完成登录。");
            }
            scanHandler.postDelayed(this, 1500);
        }
    };

    private static final String SCRAPER_SCRIPT = """
        (function(){
          try {
            const table=document.querySelector('#kbgrid_table_0')||Array.from(document.querySelectorAll('iframe')).map(function(frame){try{return frame.contentDocument?.querySelector('#kbgrid_table_0');}catch(_){return null;}}).find(Boolean);
            if(!table)return JSON.stringify({state:'waiting:table'});
              const dayNames=['星期一','星期二','星期三','星期四','星期五'];
              const entries=[];
              const parseWeeks=function(text){
                return text.replace(/第/g,'').replace(/周/g,'').split(',').flatMap(function(part){
                  const m=part.match(/^(\\d+)(?:-(\\d+))?$/);
                  if(!m)return [];
                  const a=Number(m[1]),b=Number(m[2]||m[1]);
                  return Array.from({length:Math.max(0,b-a+1)},function(_,i){return a+i;});
                });
              };
              Array.from(table.querySelectorAll('td.td_wrap')).forEach(function(cell){
                const coord=(cell.id||'').match(/^(\\d+)-(\\d+)$/);
                if(!coord)return;
                const day=Number(coord[1]),slot=Number(coord[2]);
                const periods={1:[1,2],2:[3,4],3:[5,6],4:[7,8],5:[9,10],6:[11,12]};
                if(!periods[slot])return;
                Array.from(cell.querySelectorAll('.timetable_con')).forEach(function(block){
                  const title=(block.querySelector('.title')?.textContent||'').trim();
                  if(!title)return;
                  const paragraphs=Array.from(block.querySelectorAll('p'));
                  const detail=function(label){
                    const p=paragraphs.find(function(x){return x.querySelector('[title^="'+label+'"]');});
                    return (p?.textContent||'').trim();
                  };
                  const tm=detail('节/周').match(/^\\((\\d+)(?:-(\\d+))?节\\)\\s*(.*)$/);
                  if(!tm)return;
                  const location=detail('上课地点').replace(/^本校区\\s*/,'').replace(/^校区[:：]\\s*/,'').replace(/^上课地点[:：]\\s*/,'');
                  const weeks=parseWeeks(tm[3].trim());
                  entries.push({title:title,day:day,dayName:dayNames[day-1],start:Number(tm[1]),end:Number(tm[2]||tm[1]),weekText:tm[3].trim(),weeks:weeks,location:location,teacher:detail('教师')});
                });
              });
              const otherRow=Array.from(table.querySelectorAll('tr')).find(function(row){return (row.textContent||'').includes('其它课程：');});
              const otherText=(otherRow?otherRow.textContent:'').replace(/^.*?其它课程：/,'').trim();
              const pattern=/([^;()]+)\\(共(\\d+)周\\)\\/(\\d+(?:-\\d+)?)周\\//g;
              const surnames='王李张刘陈杨黄赵周吴徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方白邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万覃武戴莫孔向汤常祝傅成严游庞樊兰殷施柳牟焦尚毕聂符耿安丛';
              Array.from(otherText.matchAll(pattern)).forEach(function(m){
                const combined=m[1].trim();let teacher='';
                for(let i=combined.length-2;i>=0;i--){const suffix=combined.slice(i);if(suffix.length<=3&&surnames.includes(combined[i])){teacher=suffix;break;}}
                const weekRange=m[3].match(/^(\\d+)(?:-(\\d+))?$/);const first=Number(weekRange?weekRange[1]:1);const last=Number(weekRange?(weekRange[2]||weekRange[1]):first);
                entries.push({title:teacher?combined.slice(0,-teacher.length):combined,teacher:teacher,location:'',day:0,start:0,end:0,extra:true,weekText:m[3]+'周',weeks:Array.from({length:Math.max(0,last-first+1)},function(_,i){return first+i;})});
              });
              const heading=(table.textContent||'').match(/([^\\n]+)的课表/);
              if(!entries.some(function(entry){return !entry.extra;}))return JSON.stringify({state:'waiting:entries'});
              return JSON.stringify({state:'success',entries:entries,studentName:heading?heading[1]:'',title:document.title,importedAt:new Date().toISOString()});
          } catch(error) { return JSON.stringify({state:'error',message:String(error.message||error).slice(0,120)}); }
        })();
        """;

    public static boolean isAllowedUrl(String value) {
        try {
            Uri uri = Uri.parse(value);
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (scheme == null || host == null || !(scheme.equals("http") || scheme.equals("https"))) return false;
            String lower = host.toLowerCase();
            return lower.equals("192.168.1.111") || lower.equals("gznylg.edu.cn") || lower.endsWith(".gznylg.edu.cn");
        } catch (Exception ignored) {
            return false;
        }
    }

    private static boolean isSchoolPageUrl(String value) {
        return isAllowedUrl(value);
    }

    private static String desktopTimetableUrl(String currentUrl, String loginUrl) {
        // Keep the VPN prefix from the login address when the mobile site redirects internally.
        String[] candidates = loginUrl != null && loginUrl.contains("/webvpn/")
            ? new String[]{loginUrl, currentUrl} : new String[]{currentUrl, loginUrl};
        for (String value : candidates) {
            if (!isAllowedUrl(value)) continue;
            Uri uri = Uri.parse(value);
            String host = uri.getHost().toLowerCase();
            String prefix = "";
            String menu = "N2151";
            if (!host.equals("192.168.1.111")) {
                String path = uri.getEncodedPath();
                java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("^(/webvpn/[^/]+/[^/]+)(?:/|$)").matcher(path == null ? "" : path);
                if (!matcher.find()) continue;
                prefix = matcher.group(1);
                menu = "N253508";
            }
            return uri.buildUpon().encodedPath(prefix + "/kbcx/xskbcx_cxXskbcxIndex.html")
                .clearQuery().appendQueryParameter("gnmkdm", menu)
                .appendQueryParameter("layout", "default").fragment(null).build().toString();
        }
        return null;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String startUrl = getIntent().getStringExtra("url");
        if (!isAllowedUrl(startUrl)) {
            setResult(Activity.RESULT_CANCELED);
            finish();
            return;
        }
        loginUrl = startUrl;

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(245, 247, 251));
        root.setFitsSystemWindows(true);

        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        toolbar.setPadding(dp(10), dp(6), dp(16), dp(6));
        toolbar.setBackgroundColor(Color.WHITE);
        Button back = new Button(this);
        back.setText("‹");
        back.setTextSize(28);
        back.setTextColor(Color.rgb(38, 60, 93));
        back.setBackgroundColor(Color.TRANSPARENT);
        toolbar.addView(back, new LinearLayout.LayoutParams(dp(48), dp(48)));
        TextView title = new TextView(this);
        title.setText("教务课表");
        title.setTextSize(16);
        title.setTextColor(Color.rgb(35, 54, 82));
        title.setTypeface(null, 1);
        toolbar.addView(title, new LinearLayout.LayoutParams(0, dp(48), 1));
        Button openTimetable = new Button(this);
        openTimetable.setText("网页版课表");
        openTimetable.setTextSize(11);
        openTimetable.setTextColor(Color.rgb(38, 60, 93));
        toolbar.addView(openTimetable, new LinearLayout.LayoutParams(dp(112), dp(48)));
        root.addView(toolbar, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(56)));
        back.setOnClickListener(view -> onBackPressed());

        ProgressBar progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        root.addView(progress, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(3)));
        portalStatus = new TextView(this);
        portalStatus.setText("正在打开个人课表；若跳转到登录页，请完成登录后再点右上角“网页版课表”。");
        portalStatus.setTextSize(11);
        portalStatus.setTextColor(Color.rgb(89, 108, 137));
        portalStatus.setPadding(dp(15), dp(9), dp(15), dp(9));
        portalStatus.setBackgroundColor(Color.rgb(244, 247, 251));
        root.addView(portalStatus, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        if (startUrl.toLowerCase().contains("xskbcx_cxxskbcxindex.html")) {
            settings.setUserAgentString(DESKTOP_USER_AGENT);
        }
        openTimetable.setOnClickListener(view -> {
            String timetableUrl = desktopTimetableUrl(webView.getUrl(), loginUrl);
            if (timetableUrl == null) {
                setPortalStatus("无法确定网页版课表地址。请先返回学校登录页面再试。");
                return;
            }
            setPortalStatus("正在打开网页版个人课表；如果页面要求登录，请先完成学校登录。");
            settings.setUserAgentString(DESKTOP_USER_AGENT);
            webView.loadUrl(timetableUrl);
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int newProgress) { progress.setProgress(newProgress); progress.setVisibility(newProgress >= 100 ? ViewGroup.GONE : ViewGroup.VISIBLE); }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri=request.getUrl(); String host=uri.getHost();
                if (host==null) return true;
                String lower=host.toLowerCase();
                boolean allowed=lower.equals("192.168.1.111") || lower.equals("gznylg.edu.cn") || lower.endsWith(".gznylg.edu.cn") || lower.equals("login.dingtalk.com") || lower.endsWith(".dingtalk.com");
                if (!allowed) { Toast.makeText(CampusPortalActivity.this,"已拦截非学校登录域名",Toast.LENGTH_SHORT).show(); return true; }
                return false;
            }
            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view,url);
                if (!isSchoolPageUrl(url)) {
                    setPortalStatus("请完成学校登录，再点右上角“网页版课表”。");
                }
            }
            @Override public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) { handler.cancel(); }
        });
        root.addView(webView, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(root);
        webView.loadUrl(startUrl);
        scanHandler.post(scanTask);
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private void setPortalStatus(String message) {
        runOnUiThread(() -> { if (portalStatus != null) portalStatus.setText(message); });
    }

    @Override protected void onDestroy() {
        scanHandler.removeCallbacks(scanTask);
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else { setResult(Activity.RESULT_CANCELED); super.onBackPressed(); }
    }

}

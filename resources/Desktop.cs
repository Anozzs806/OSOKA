// Cross-process shell attachment. Only OSOKA's own HWND is modified.
// No wallpaper registry values, desktop icons or shell window styles are changed.
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Automation;
using H=System.IntPtr;
class Desktop {
 [StructLayout(LayoutKind.Sequential)] struct Point {public int x,y;}
 [StructLayout(LayoutKind.Sequential)] struct Rect {public int x,y,r,b;}
 delegate bool Callback(H h,H p);
 [DllImport("user32.dll")] static extern H SetThreadDpiAwarenessContext(H v);
 [DllImport("user32.dll")] static extern H FindWindow(string c,string title);
 [DllImport("user32.dll")] static extern H FindWindowEx(H parent,H after,string c,string title);
 [DllImport("user32.dll")] static extern bool EnumWindows(Callback cb,H arg);
 [DllImport("user32.dll")] static extern H SendMessageTimeout(H h,uint m,H w,H l,uint flags,uint ms,out H result);
 [DllImport("user32.dll")] static extern H GetParent(H h);
 [DllImport("user32.dll")] static extern H SetParent(H h,H parent);
 [DllImport("user32.dll")] static extern bool IsWindow(H h);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(H h);
 [DllImport("user32.dll")] static extern bool IsIconic(H h);
 [DllImport("user32.dll")] static extern int GetWindowLong(H h,int index);
 [DllImport("user32.dll")] static extern int SetWindowLong(H h,int index,int style);
 [DllImport("user32.dll")] static extern int GetClassName(H h,StringBuilder name,int size);
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(H h,out uint pid);
 [DllImport("user32.dll")] static extern bool ScreenToClient(H h,ref Point p);
 [DllImport("user32.dll")] static extern bool SetWindowPos(H h,H after,int x,int y,int w,int height,uint flags);
 [DllImport("user32.dll")] static extern bool ShowWindow(H h,int mode);
 [DllImport("user32.dll")] static extern bool GetWindowRect(H h,out Rect rect);
 [DllImport("user32.dll")] static extern H GetWindow(H h,int cmd);
 [DllImport("user32.dll")] static extern H WindowFromPoint(Point p);
 [DllImport("dwmapi.dll",EntryPoint="DwmGetWindowAttribute")] static extern int Bounds(H h,int key,out Rect r,int bytes);
 [DllImport("dwmapi.dll",EntryPoint="DwmGetWindowAttribute")] static extern int Cloak(H h,int key,out int r,int bytes);
 [DllImport("gdi32.dll")] static extern H CreateRectRgn(int x,int y,int r,int b);
 [DllImport("gdi32.dll")] static extern int CombineRgn(H result,H a,H b,int op);
 [DllImport("gdi32.dll")] static extern bool DeleteObject(H obj);
 static readonly H zero=H.Zero;
 static H prog,icons,host,after,wall;
 static int x,y,w,height;
 static string Name(H h){var sb=new StringBuilder(160);GetClassName(h,sb,160);return sb.ToString();}
 static uint Owner(H h){uint pid;GetWindowThreadProcessId(h,out pid);return pid;}
 static string last="";
 static void Say(string msg){if(msg!=last){Console.WriteLine(msg);Console.Out.Flush();last=msg;}}
 static bool FindHost(){
   prog=FindWindow("Progman",null);
   if(prog==zero)return false;
   H result;
   SendMessageTimeout(prog,0x052c,new H(13),new H(1),2,1000,out result);
   icons=zero;host=zero;after=zero;
   EnumWindows(delegate(H root,H unused){
     H view=FindWindowEx(root,zero,"SHELLDLL_DefView",null);
     if(view==zero||Owner(root)!=Owner(prog))return true;
     icons=view;
     H nested=FindWindowEx(root,zero,"WorkerW",null);
     // Raised desktop (24H2+) places the wallpaper WorkerW inside Progman.
     if(root==prog && (nested!=zero || (GetWindowLong(root,-20)&0x200000)!=0)){
       host=root;after=view;
     }else{
       H lower=FindWindowEx(zero,root,"WorkerW",null);
       while(lower!=zero && (Owner(lower)!=Owner(prog)||!IsWindowVisible(lower)))
         lower=FindWindowEx(zero,lower,"WorkerW",null);
       if(lower!=zero)host=lower;
       else if(root==prog){host=root;after=view;}
     }
     return false;
   },zero);
   return host!=zero && icons!=zero;
 }
 static bool Below(){
   if(GetParent(wall)!=host||!IsWindow(icons))return false;
   if(after==zero)return Name(host)=="WorkerW";
   for(H z=GetWindow(wall,3);z!=zero;z=GetWindow(z,3))if(z==icons)return true;
   return false;
 }
 [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(H hwnd,uint key,byte opacity,uint flags);
 static bool Attach(){
   ShowWindow(wall,0);
   if(!FindHost())return false;
   int style=GetWindowLong(wall,-16);
   SetWindowLong(wall,-16,(style&~unchecked((int)0x80CF0000))|0x40000000);
   SetWindowLong(wall,-20,(GetWindowLong(wall,-20)&~0x40008)|0x080800A0);
   SetLayeredWindowAttributes(wall,0,255,2);
   SetParent(wall,host);
   if(GetParent(wall)!=host)return false;
   Point p=new Point{x=x,y=y};
   if(!ScreenToClient(host,ref p)||!SetWindowPos(wall,after,p.x,p.y,w,height,0x30)||!Below())return false;
   ShowWindow(wall,4);
   return IsWindowVisible(wall)&&Below();
 }
 static bool Covered(){
   H area=CreateRectRgn(x+2,y+2,x+w-2,y+height-2);
   bool covered=false;
   try{
     EnumWindows(delegate(H win,H arg){
       if(win==prog||win==host||win==GetParent(icons))return false;
       if(!IsWindowVisible(win)||IsIconic(win)||(GetWindowLong(win,-20)&0x20)!=0)return true;
       string c=Name(win);
       if(c=="WorkerW"||c=="Progman"||c=="Shell_TrayWnd"||c=="Shell_SecondaryTrayWnd")return true;
       int cloaked;
       if(Cloak(win,14,out cloaked,4)==0&&cloaked!=0)return true;
       Rect r;
       if(Bounds(win,9,out r,16)!=0&&!GetWindowRect(win,out r))return true;
       if(r.r<=x||r.b<=y||r.x>=x+w||r.y>=y+height)return true;
       H clip=CreateRectRgn(r.x,r.y,r.r,r.b);
       covered=CombineRgn(area,area,clip,4)==1;
       DeleteObject(clip);
       return !covered;
     },zero);
     return covered;
   }finally{DeleteObject(area);}
 }
 static void Inspect(){
   Console.WriteLine("Host "+Name(host)+" "+host+" icons "+icons+" raised "+(after!=zero));
   for(H z=GetWindow(host,5);z!=zero;z=GetWindow(z,2)){
      Rect r;GetWindowRect(z,out r);
      Console.WriteLine(Name(z)+" "+z+" "+IsWindowVisible(z)+" "+r.x+","+r.y+"-"+r.r+","+r.b);
   }
   H list=FindWindowEx(icons,zero,"SysListView32",null);
   Console.WriteLine("Desktop icons visible: "+IsWindowVisible(list));
   Console.WriteLine("Hit "+Name(WindowFromPoint(new Point{x=22,y=28})));
 }
 // The shell retains the mouse. Accept a short press and release on the
 // same control only when Explorer reports empty space at both endpoints.
 [DllImport("user32.dll")] static extern bool GetCursorPos(out Point p);
 [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
 static volatile int[] zones=new int[0];
 static volatile bool exposed;
 static void ReadZones(){
   string line;
   while((line=Console.ReadLine())!=null){
     string[] fields=line.Split(' ');
     int[] values=new int[16];
     bool ok=fields.Length==16;
     for(int i=0;i<16&&ok;i++)ok=int.TryParse(fields[i],out values[i])&&values[i]>=0&&values[i]<=10000;
     zones=ok?values:new int[0];
   }
 }
 static int Hit(int[] rects,int a,int b){
   for(int i=0;i+3<rects.Length;i+=4)
     if(a>=rects[i]&&a<rects[i+2]&&b>=rects[i+1]&&b<rects[i+3])return i/4;
   return -1;
 }
 static bool EmptyDesktop(Point p){
   H hit=WindowFromPoint(p);
   if(hit==zero||Owner(hit)!=Owner(prog))return false;
   H list=FindWindowEx(icons,zero,"SysListView32",null);
   if(!IsWindowVisible(list))return hit==icons||hit==prog||hit==host;
   if(hit!=list)return false;
   try{
     AutomationElement item=AutomationElement.FromPoint(new System.Windows.Point(p.x,p.y));
     return item!=null&&item.Current.ControlType==ControlType.List&&item.Current.NativeWindowHandle==list.ToInt32();
   }catch{return false;}
 }
 static void CheckButtons(){
   SetThreadDpiAwarenessContext(new H(-4));
   int armed=-1,press=-1,start=0;Point down=new Point();
   while(true){
     int[] rects=zones;
     Point p;
     if(!exposed||rects.Length==0||!GetCursorPos(out p)){armed=press=-1;Thread.Sleep(120);continue;}
     int a=(int)((long)(p.x-x)*10000/w),b=(int)((long)(p.y-y)*10000/height);
     int target=Hit(rects,a,b);
     if(target<0){armed=press=-1;Thread.Sleep(32);continue;}
     bool held=GetAsyncKeyState(1)<0;
     if(!held){
       if(press==target&&unchecked((uint)(Environment.TickCount-start))<750&&Math.Abs(p.x-down.x)<6&&Math.Abs(p.y-down.y)<6&&EmptyDesktop(p)&&exposed){
         int i=4*target;
         int part=target==3?(a-rects[i])*10000/(rects[i+2]-rects[i]):0;
         Console.WriteLine("hit "+target+" "+part);
         Console.Out.Flush();
       }
       armed=target;press=-1;
     }else if(armed==target){
       armed=-1;down=p;start=Environment.TickCount;
       press=EmptyDesktop(p)?target:-1;
     }else if(press!=target)press=-1;
     Thread.Sleep(16);
   }
 }
 static int Main(string[] args){
   SetThreadDpiAwarenessContext(new H(-4));
   if(args.Length==1&&args[0]=="--inspect"){if(!FindHost())return 1; Inspect();return 0;}
   if(args.Length==1&&args[0]=="--probe-controls"){
     prog=FindWindow("Progman",null);
     if(prog==zero)return 2;
     EnumWindows(delegate(H root,H unused){
       H view=FindWindowEx(root,zero,"SHELLDLL_DefView",null);
       if(view==zero||Owner(root)!=Owner(prog))return true;
       icons=view;host=root;return false;
     },zero);
     Rect bounds;
     if(icons==zero||!GetWindowRect(icons,out bounds))return 2;
     int tested=0,empty=0,ignored=0;
     for(int j=1;j<=10;j++)for(int i=1;i<=16;i++){
       Point p=new Point{x=bounds.x+(bounds.r-bounds.x)*i/17,y=bounds.y+(bounds.b-bounds.y)*j/11};
       H hit=WindowFromPoint(p);
       if(hit!=icons&&hit!=host&&hit!=FindWindowEx(icons,zero,"SysListView32",null)){ignored++;continue;}
       tested++;if(EmptyDesktop(p))empty++;
     }
     Console.WriteLine("Exposed samples: "+tested+" empty: "+empty+" other windows skipped: "+ignored);
     return 0;
   }
   if(args.Length==1&&args[0]=="--check-buttons"){
     int[] sample={10,10,50,50,0,0,0,0,60,10,100,50,0,55,100,60};
     if(Hit(sample,49,45)!=0||Hit(sample,50,45)!=-1||Hit(sample,94,23)!=2||Hit(sample,60,56)!=3||Hit(sample,11,60)!=-1)return 4;
     Console.WriteLine("Button hit tests passed.");return 0;
   }
   if(args.Length!=6)return 2;
   wall=new H(long.Parse(args[0]));uint pid=uint.Parse(args[1]);
   x=int.Parse(args[2]);y=int.Parse(args[3]);w=int.Parse(args[4]);height=int.Parse(args[5]);
   if(pid==0||Owner(wall)!=pid || !Name(wall).StartsWith("Chrome_WidgetWin"))return 3;
   bool attached=false;
   new Thread(ReadZones){IsBackground=true}.Start();
   new Thread(CheckButtons){IsBackground=true}.Start();
   while(IsWindow(wall)&&Owner(wall)==pid){
     if(!attached||!Below()||!IsWindowVisible(host)||!IsWindow(prog)){
        exposed=false;attached=Attach();
        if(!attached){ShowWindow(wall,0);Say("error");Thread.Sleep(1800);continue;}
        Say("attached "+(after==zero?"WorkerW":"Progman"));
     }
     if(!IsWindowVisible(wall))ShowWindow(wall,4);
     exposed=!Covered();Say(exposed?"visible":"covered");
     Thread.Sleep(450);
   }
   return 0;
 }
}

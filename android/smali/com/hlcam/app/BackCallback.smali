.class public Lcom/hlcam/app/BackCallback;
.super Ljava/lang/Object;
.implements Landroid/webkit/ValueCallback;

.field private final activity:Lcom/hlcam/app/MainActivity;

.method public constructor <init>(Lcom/hlcam/app/MainActivity;)V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    iput-object p1, p0, Lcom/hlcam/app/BackCallback;->activity:Lcom/hlcam/app/MainActivity;
    return-void
.end method

.method public onReceiveValue(Ljava/lang/Object;)V
    .locals 1

    const-string v0, "true"
    invoke-virtual {v0, p1}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z
    move-result v0
    if-nez v0, :handled
    iget-object v0, p0, Lcom/hlcam/app/BackCallback;->activity:Lcom/hlcam/app/MainActivity;
    invoke-virtual {v0}, Lcom/hlcam/app/MainActivity;->performSuperBack()V

    :handled
    return-void
.end method

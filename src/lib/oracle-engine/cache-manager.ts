// A request-local manager: pending promises never cross Worker invocations.
export class RequestDataManager {
  private readonly entries = new Map<string, Promise<unknown>>();
  async load<T>(key:string, loader:()=>Promise<T>):Promise<T> {
    const existing=this.entries.get(key); if(existing) return existing as Promise<T>;
    const pending=loader(); this.entries.set(key,pending);
    try{return await pending;}catch(error){this.entries.delete(key);throw error;}
  }
}

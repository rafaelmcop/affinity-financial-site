// Fixed diagnostic codes only: never log SQL, credentials, request bodies or customer data.
export function runtimeFailureCode(error){
 let text='';for(let item=error,depth=0;item&&depth<3;item=item.cause,depth++)text+=' '+String(item.message||item);
 if(/daily.*limit|quota/i.test(text))return 'quota_exceeded';
 if(/too many.*(?:subrequests|api requests)|subrequest.*limit/i.test(text))return 'subrequest_limit';
 if(/network connection lost|connection reset|fetch failed/i.test(text))return 'network_interrupted';
 if(/SQLITE_(?:BUSY|LOCKED)|D1_(?:RESET|TRANSIENT)|D1.*(?:overload|temporar|timeout|timed out|internal error|connection|reset)/i.test(text))return 'database_transient';
 if(/no such (?:table|column)/i.test(text))return 'database_schema';
 if(/body.*(?:used|locked|disturbed)|immutable headers/i.test(text))return 'response_state';
 if(/timeout|timed out|aborted/i.test(text))return 'operation_timeout';
 return 'unclassified';
}

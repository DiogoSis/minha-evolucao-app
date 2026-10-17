import Constants, { ExecutionEnvironment } from 'expo-constants';

export const isDemo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
